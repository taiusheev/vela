import type { CareKind } from "@vela/contracts";
import { genericChips, genericWeeklySuggestion } from "./defaults.ts";
import { MODEL_FOR } from "./models.ts";
import { PROMPTS, promptFor } from "./prompts/index.ts";
import {
  type Ai,
  type AiCallName,
  type AiCallRecord,
  type AiCallTypes,
  type AiOutcome,
  INPUT_SCHEMAS,
  type ReplyItem,
  type UnderstandInput,
} from "./types.ts";

export interface FakeAiCall {
  readonly call: AiCallName;
  readonly input: unknown;
}

/** An `Ai` for tests that also lists every call it received, overridden or not, in order. */
export interface FakeAi extends Ai {
  readonly calls: readonly FakeAiCall[];
}

type Method<K extends AiCallName> = (
  input: AiCallTypes[K]["input"],
) => Promise<AiOutcome<AiCallTypes[K]["output"]>>;

/** The phrases the fake care call notices, with the kind and the shop word it returns. */
const FAKE_CARE_PHRASES: ReadonlyArray<readonly [string, CareKind, string | null]> = [
  ["the rice is almost gone", "groceries", "rice"],
  ["米快沒了", "groceries", "米"],
  ["too tired to cook", "meal", null],
  ["the water heater stopped working", "home_repair", null],
  ["熱水器壞了", "home_repair", null],
  ["I need a ride to the market", "ride", null],
  ["沒人載我", "ride", null],
  ["my refill is waiting at the pharmacy", "pickup", null],
];

/**
 * A deterministic `Ai`: the same input always yields the same successful outcome, derived from the
 * input so tests can see what flowed through. Overrides replace whole methods, for example to make
 * `flag` raise a flag or `understand` fail. Like the real client, it parses every input first: an
 * input the real client would reject rejects here too, unrecorded, and over-long text reaches the
 * override or default already shortened.
 *
 * The default understanding keeps no mentions and no mood words, so it keeps no health mention and no
 * `unwell` whether or not she agreed to health words (`healthWordsConsent`), as the real prompt must
 * without that consent; a test of what services do with health words overrides `understand`. Its
 * summary is her answer as given, so tests can see what flowed through.
 */
export function createFakeAi(overrides: Partial<Ai> = {}): FakeAi {
  const calls: FakeAiCall[] = [];

  function method<K extends AiCallName>(
    call: K,
    override: Method<K> | undefined,
    fallback: (input: AiCallTypes[K]["input"]) => AiCallTypes[K]["output"],
  ): Method<K> {
    return async (rawInput) => {
      const input = INPUT_SCHEMAS[call].parse(rawInput);
      calls.push({ call, input: rawInput });
      if (override !== undefined) {
        return override(input);
      }
      return {
        ok: true,
        value: fallback(input),
        record: {
          ...fakeRecord(call),
          promptVersion: promptFor(call, input).version,
        },
      };
    };
  }

  return {
    calls,
    understand: method("understand", overrides.understand, (input) => ({
      summary: fakeSummary(input),
      moodWords: [],
      mentions: { people: [], places: [], plans: [], health: [], dates: [] },
      away: null,
      dated: [],
      language: input.lang,
    })),
    flag: method("flag", overrides.flag, () => ({
      flag: false,
      category: null,
      severity: null,
      evidenceQuote: null,
    })),
    chips: method("chips", overrides.chips, (input) => ({ chips: genericChips(input.lang) })),
    suggest: method("suggest", overrides.suggest, (input) => ({
      type: input.rotationType,
      text: `${input.recipientAddress}, what are you doing today?`,
      source: "rotation",
    })),
    translate: method("translate", overrides.translate, (input) => ({
      text: `[${input.to}] ${input.text}`,
    })),
    readback: method("readback", overrides.readback, (input) => ({
      lines: input.replies.map(replyLine),
    })),
    hello: method("hello", overrides.hello, (input) => ({
      lines: [
        input.replies.length > 0
          ? input.replies.map(replyLine).join(" ")
          : `A warm morning from the family, ${input.addressForm}.`,
        "Nothing new from the family today. How are you this morning?",
      ],
    })),
    weeklyRead: method("weekly_read", overrides.weeklyRead, (input) => ({
      // The day summaries as they are, up to the four lines a read holds: never a count, which a
      // weekly read's lines must not carry even in tests of the services that store them.
      lines: input.days
        .map((day) => day.summary?.trim() ?? "")
        .filter((summary) => summary.length > 0)
        .slice(0, 4),
      suggestion: genericWeeklySuggestion(input.lang, input.elderName),
      // The last day with a summary, as a real draft would build on what she said most recently.
      suggestionDay:
        input.days.filter((day) => (day.summary?.trim() ?? "") !== "").at(-1)?.date ?? null,
    })),
    // Her first sentence, word for word, as a moment, so tests can see what flowed through.
    memoryPick: method("memory_pick", overrides.memoryPick, (input) => {
      const first = input.answer.split(/(?<=[.!?。！？])\s*/)[0]?.trim() ?? "";
      return { picks: first.length === 0 ? [] : [{ quote: first, kind: "moment" as const }] };
    }),
    // Her first three moments as one story, titled with the first words of the first, so tests can
    // see what flowed through.
    storyWeave: method("story_weave", overrides.storyWeave, (input) => {
      const [first] = input.moments;
      if (input.moments.length < 3 || first === undefined) return { stories: [] };
      const title = first.quote.split(/\s+/).slice(0, 3).join(" ");
      return {
        stories: [
          { title, title_from: first.id, moments: input.moments.slice(0, 3).map((m) => m.id) },
        ],
      };
    }),
    // Questions that name the era and the caller's line, so tests can see what flowed through.
    photoQuestion: method("photo_question", overrides.photoQuestion, (input) => ({
      questions:
        input.lang === "zh-TW"
          ? ["這是在哪裡呢？", input.era === "old" ? "那天發生了什麼事？" : "您會怎麼做呢？"]
          : [
              input.caption === null
                ? "Where is this?"
                : `What do you see here, ${input.addressForm}?`,
              input.era === "old" ? "What happened that day?" : "What would you do with this?",
            ],
    })),
    // Needs from a few fixed phrases found in her words, quoted exactly, so tests can see what
    // flowed through and drive code's checks; anything else notices nothing.
    careNeeds: method("care_needs", overrides.careNeeds, (input) => ({
      needs: FAKE_CARE_PHRASES.flatMap(([phrase, kind, item]) =>
        input.answer.text.includes(phrase) ? [{ kind, quote: phrase, line: phrase, item }] : [],
      ).slice(0, 3),
    })),
    // Her answers as the steps, as she said them, so tests can see what flowed through.
    recipe: method("recipe", overrides.recipe, (input) => ({
      title: input.ask ?? "Recipe",
      ingredients: [],
      steps: input.answers,
      remarks: [],
    })),
    // One tentative reading quoting her first worded message, and feedback naming each person's
    // first ask, so tests can see what flowed through without a model.
    weeklyInsight: method("weekly_insight", overrides.weeklyInsight, (input) => {
      const hers = input.days.flatMap((day) =>
        day.messages.flatMap((message) =>
          message.from === "elder" && message.text !== null && message.text.trim() !== ""
            ? [{ date: day.date, text: message.text.trim().slice(0, 200) }]
            : [],
        ),
      );
      const first = hers[0];
      return {
        readings:
          first === undefined
            ? []
            : [
                {
                  about: "elder" as const,
                  reading: `${input.elderName} may have more to say about this.`,
                  quotes: [first],
                  sureness: "tentative" as const,
                },
              ],
        feedback: input.family.flatMap((person) => {
          const asked = input.days.find((day) => day.ask?.from === person.key);
          const wrote = input.days.some((day) =>
            day.messages.some((message) => message.from === person.key),
          );
          return person.feedback && (asked !== undefined || wrote)
            ? [
                {
                  key: person.key,
                  landed:
                    asked === undefined
                      ? `Your replies reached ${input.elderName}.`
                      : `Your ask on ${asked.weekday} reached ${input.elderName}.`,
                  tryNext: `Ask ${input.elderName} one more thing about this week.`,
                },
              ]
            : [];
        }),
      };
    }),
  };
}

/** The record the fake attaches: the real route and prompt version, with nothing spent. */
export function fakeRecord(call: AiCallName, error?: string): AiCallRecord {
  const record: AiCallRecord = {
    call,
    promptVersion: PROMPTS[call].version,
    model: MODEL_FOR[call],
    ok: error === undefined,
    tokensIn: 0,
    tokensOut: 0,
    tokensCached: 0,
    latencyMs: 0,
    costUsd: 0,
  };
  return error === undefined ? record : { ...record, error };
}

const SUMMARY_LENGTH = 120;

function fakeSummary(input: UnderstandInput): string {
  return input.answer.text.trim().slice(0, SUMMARY_LENGTH) || "answered";
}

function replyLine(reply: ReplyItem): string {
  return `${reply.name}: ${reply.text ?? reply.kind}`;
}
