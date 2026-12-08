import { Trans, useLingui } from "@lingui/react/macro";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Pressable, RefreshControl, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiConfigured, withdrawAsk } from "../../src/api/client.ts";
import { useIdempotencyKey } from "../../src/api/idempotency.ts";
import { accountsConfigured, useAccount } from "../../src/auth/clerk.tsx";
import { CareCard } from "../../src/components/care.tsx";
import { FamilyChooser } from "../../src/components/family-chooser.tsx";
import { FindYourWay } from "../../src/components/find-your-way.tsx";
import { FirstDaysGuide } from "../../src/components/first-days.tsx";
import { LightOnMoment } from "../../src/components/light-on.tsx";
import { LoadingShapes } from "../../src/components/loading-shapes.tsx";
import { NotOkayFollowUp } from "../../src/components/not-okay-follow-up.tsx";
import { ParentPhotoNudge } from "../../src/components/parent-photo-settings.tsx";
import { QuietNoticeSheet } from "../../src/components/quiet-notice.tsx";
import { RemindersCard } from "../../src/components/reminders.tsx";
import { InboxSheet, useInbox } from "../../src/components/today-feed.tsx";
import {
  FamilyFeed,
  FamilyWindows,
  TodayAnswer,
  WeekWindowsCard,
} from "../../src/components/today-glance.tsx";
import {
  MorningLight,
  SectionTitle,
  SoftCard,
  TodayHeader,
} from "../../src/components/today-hero.tsx";
import { Card, Eyebrow, SecondaryButton, Words } from "../../src/components/ui.tsx";
import { StatusBand, useStatusBand } from "../../src/components/warm.tsx";
import { useAskOutcome } from "../../src/data/ask-outcome.tsx";
import { askRecipient, canAsk } from "../../src/data/ask-target.ts";
import { showsFirstDays } from "../../src/data/first-days.ts";
import { localDayMonth } from "../../src/data/format.ts";
import { lightOnKey, lightsToWelcome } from "../../src/data/light-on.ts";
import { demoDataAllowed } from "../../src/data/live-state.ts";
import { quietFixtureFor } from "../../src/data/quiet.ts";
import { selectedLight } from "../../src/data/selected-light.ts";
import {
  notOkayExampleFixture,
  quietExampleFixture,
  type TodayExchange,
  type TodayLight,
  type TomorrowTurn,
} from "../../src/data/today.ts";
import { useAway } from "../../src/data/useAway.ts";
import { useCallingNumber } from "../../src/data/useCallingNumber.ts";
import { useCapabilities } from "../../src/data/useCapabilities.ts";
import { useFamily } from "../../src/data/useFamily.ts";
import { usePullRefresh } from "../../src/data/usePullRefresh.ts";
import { useQuiet } from "../../src/data/useQuiet.ts";
import { type TodayView, useToday } from "../../src/data/useToday.ts";
import { widgetSnapshot, writeWidget } from "../../src/device/widget.ts";
import { usePush } from "../../src/push/provider.tsx";
import { readFlag, writeFlag } from "../../src/storage/flags.ts";
import { usePalette } from "../../src/theme/theme.tsx";
import { hitSlop, space } from "../../src/theme/tokens.ts";

/** Who asked whom, as the exchange names it: on its own card, and in the portrait over her answer. */
function useAskedLine(): (exchange: TodayExchange) => string {
  const { t } = useLingui();
  return (exchange) => {
    const asker = exchange.asker;
    const recipient = exchange.recipient;
    return asker === undefined
      ? t`A hello for ${recipient}`
      : exchange.draftedByVela === true
        ? t`${asker} asked ${recipient} · written by Vela`
        : t`${asker} asked ${recipient}`;
  };
}

function TomorrowCard({ tomorrow }: { tomorrow: TomorrowTurn }) {
  const { t } = useLingui();
  const by = tomorrow.asked?.by;
  const name = tomorrow.name;
  // Each card names whose morning it is: a family where two keep a light sees two.
  const recipient = tomorrow.recipient;
  // A claimed morning shows the ask that claimed it; only a free one offers a suggestion.
  const suggestion = tomorrow.asked === undefined ? tomorrow.suggestion : undefined;
  const card = (
    <SoftCard>
      <Eyebrow>
        {tomorrow.asked !== undefined
          ? tomorrow.asked.draftedByVela === true
            ? t`Tomorrow · ${by} asks ${recipient} · written by Vela`
            : t`Tomorrow · ${by} asked ${recipient}`
          : tomorrow.pending
            ? t`Tomorrow · ${recipient}`
            : tomorrow.mine
              ? t`Tomorrow · your turn to ask ${recipient}`
              : t`Tomorrow · ${name}'s turn to ask ${recipient}`}
      </Eyebrow>
      {tomorrow.asked !== undefined ? (
        <>
          <Words variant="voice">{tomorrow.asked.text}</Words>
          <Words variant="caption" tone="ink3">
            <Trans>Into {recipient}'s morning.</Trans>
          </Words>
          {tomorrow.asked.withdrawableId === undefined ? null : (
            <WithdrawLink exchangeId={tomorrow.asked.withdrawableId} />
          )}
        </>
      ) : suggestion === undefined ? null : (
        <>
          {/* Vela's, as on Ask: without it a suggestion reads like an ask already on its way. */}
          <Words variant="caption" tone="ink2">
            {suggestion.fromHerWords ? (
              <Trans>Vela suggests · from {recipient}'s own words</Trans>
            ) : (
              <Trans>Vela suggests</Trans>
            )}
          </Words>
          <Words variant="body" tone="ink2">
            {suggestion.text}
          </Words>
          <Words variant="button" tone="action">
            <Trans>Use this</Trans>
          </Words>
        </>
      )}
    </SoftCard>
  );
  if (suggestion === undefined) return card;
  // The whole card is the way in, as in the prototype. Only ids travel in the route, never her
  // words: Ask reads the suggestion from the same Today, and asks the person it is for.
  return (
    <Pressable
      accessibilityRole="button"
      // A hint, not a label, so a screen reader still reads the suggestion itself.
      accessibilityHint={t`Use this suggestion`}
      hitSlop={hitSlop}
      onPress={() =>
        router.push({
          pathname: "/ask",
          params: { recipient: tomorrow.recipientId, suggestion: suggestion.id },
        })
      }
    >
      {card}
    </Pressable>
  );
}

export default function TodayScreen() {
  const day = useToday();
  return <FamilyToday key={day.familyId ?? ""} day={day} />;
}

function FamilyToday({ day }: { day: TodayView }) {
  const pull = usePullRefresh(day.refresh);
  // The home screen widget follows the lights each time the real day arrives.
  const widgetLights = day.today.lights;
  // biome-ignore lint/correctness/useExhaustiveDependencies: written once per fetched day, not per render.
  useEffect(() => {
    if (day.live) writeWidget(widgetSnapshot(widgetLights, new Date()));
  }, [day.live, day.updatedAt]);
  const palette = usePalette();
  const { t } = useLingui();
  const askedLine = useAskedLine();
  const [quietOpen, setQuietOpen] = useState(false);
  const [selectedParent, setSelectedParent] = useState<string>();
  // How the example notice was settled; its sentence is chosen as it renders, in the language shown.
  const [resolution, setResolution] = useState<"fine" | "wait" | undefined>();
  // The demo's ask to look in: answered by Lena a moment later, as a neighbour would.
  const [demoAsked, setDemoAsked] = useState<string[]>([]);
  const [demoUseful, setDemoUseful] = useState<boolean | null>(null);
  const insets = useSafeAreaInsets();
  const band = useStatusBand();
  const { capabilities } = useCapabilities();
  const push = usePush();
  const [inboxOpen, setInboxOpen] = useState(false);
  useFocusEffect(
    useCallback(() => {
      if (apiConfigured()) day.refresh();
    }, [day.refresh]),
  );
  const { trouble, noAccount, noFamily, live, organiser, familyId } = day;
  // `/?example=quiet` shows the example day gone quiet, only in the demo with no API: a real day,
  // or the fixtures standing in while it loads, is never replaced.
  const {
    example,
    quiet: tappedEventId,
    lighton,
  } = useLocalSearchParams<{
    example?: string;
    quiet?: string;
    lighton?: string;
  }>();
  const today =
    demoDataAllowed(apiConfigured(), accountsConfigured()) && example === "quiet"
      ? quietExampleFixture()
      : demoDataAllowed(apiConfigured(), accountsConfigured()) && example === "not-okay"
        ? notOkayExampleFixture()
        : day.today;
  const contactKey = today.lights
    .filter((light) => light.notOkayAt !== undefined)
    .map((light) => `${light.memberId}:${light.notOkayAt}`)
    .join("|");
  const needsContact = contactKey !== "";
  // A first run, or an account that belongs to no family yet: onboarding is where that starts (A1).
  useEffect(() => {
    if (noAccount || noFamily) router.replace("/onboarding");
  }, [noAccount, noFamily]);
  const quiet = today.lights.find((light) => light.state === "quiet");
  // The event the sheet opened on stays its own until it is closed: once it is settled, Today no
  // longer shows the light quiet, and the organiser should still read how it was settled.
  const [openEventId, setOpenEventId] = useState<string | undefined>();
  // push: a tapped quiet notice names its event (`?quiet=`), which may be of a family Today does not
  // show; the API gives it only to that family's organisers, so the read itself decides. An event
  // that is settled reads as settled, and one the reader may not see opens nothing.
  const [fromTap, setFromTap] = useState(false);
  useEffect(() => {
    if (tappedEventId === undefined || tappedEventId.length === 0) return;
    setOpenEventId(tappedEventId);
    setFromTap(true);
    setQuietOpen(true);
    // Taken once: a later return to Today must not open it again.
    router.setParams({ quiet: undefined });
  }, [tappedEventId]);
  const liveQuiet = useQuiet(openEventId, live && (organiser || fromTap));
  const calling = useCallingNumber(familyId, liveQuiet.memberId);
  // The sheet opens itself once for each quiet morning (spec A11), and only for the family's
  // organisers, whom the notice is for. Keyed on the event, not the light, which is a new object
  // every time Today is read, so a sheet the organiser closed does not keep coming back.
  const quietKey = quiet === undefined ? undefined : (quiet.quietEventId ?? quiet.memberId);
  const quietEvent = quiet?.quietEventId;
  const mayOpen = demoDataAllowed(apiConfigured(), accountsConfigured()) || (live && organiser);
  const openQuiet = (light: TodayLight) => {
    if (light.quietEventId !== undefined) setOpenEventId(light.quietEventId);
    setQuietOpen(true);
  };
  useEffect(() => {
    if (quietKey !== undefined && mayOpen && !needsContact) {
      if (quietEvent !== undefined) setOpenEventId(quietEvent);
      setQuietOpen(true);
    } else if (quietKey === undefined && !live) {
      setResolution(undefined);
    }
  }, [quietKey, quietEvent, mayOpen, live, needsContact]);
  const name = quiet?.displayName ?? t`Mom`;
  const notice = !demoDataAllowed(apiConfigured(), accountsConfigured())
    ? liveQuiet.notice
    : {
        ...quietFixtureFor(name),
        useful: demoUseful,
        contacts: quietFixtureFor(name).contacts.map((contact) =>
          demoAsked.includes(contact.id)
            ? { ...contact, asked: { at: "11:20", reply: "yes" as const } }
            : contact,
        ),
        resolution:
          resolution === "fine"
            ? t`You said ${name} is fine. Nothing else was sent.`
            : resolution === "wait"
              ? t`Waiting two hours. You will hear again at 13:00 if it is still quiet.`
              : undefined,
        // Only "she's fine" settles the example morning; a wait does not, as in the live sheet.
        ...(resolution === "fine" ? { settled: true } : {}),
      };
  // A13: the first time an organiser sees her lit with no Vela Light yet, the offer opens, once on
  // this device; You opens it again whenever they want it.
  const lit = today.lights.find((light) => light.state === "lit");
  const plans = useFamily(familyId, live && organiser && lit !== undefined);
  const offerFor =
    capabilities?.billing === true && live && organiser && plans.live && !needsContact
      ? plans.family.keptLight.find((row) => row.memberId === lit?.memberId && row.plan === "none")
          ?.memberId
      : undefined;
  useEffect(() => {
    if (offerFor === undefined) return;
    let current = true;
    const flag = `light-offered.${offerFor}`;
    void readFlag(flag).then(async (shown) => {
      if (!current || shown) return;
      await writeFlag(flag);
      if (current) router.push({ pathname: "/vela-light", params: { member: offerFor } });
    });
    return () => {
      current = false;
    };
  }, [offerFor]);
  // Her light coming on plays once for each of her days on this device, the first time Today shows
  // it lit; not over the quiet notice, and never from data still on its way. The demo plays it only
  // when asked (`?lighton=1`, or holding a lit window), so its example day opens straight on Today.
  const portraitFamily = familyId === undefined ? "example" : familyId;
  const [welcome, setWelcome] = useState<TodayLight[]>([]);
  // Her explicit request takes over from an already-open quiet notice, inbox or celebration.
  // This runs when the request arrives; an organiser may still open another parent's notice.
  useEffect(() => {
    if (contactKey === "") return;
    setQuietOpen(false);
    setInboxOpen(false);
    setWelcome([]);
  }, [contactKey]);
  const mayWelcome = live && !day.loading && !quietOpen && !needsContact;
  const welcomeKeys = mayWelcome
    ? lightsToWelcome(today.lights, portraitFamily, new Set())
        .map((light) => lightOnKey(portraitFamily, light))
        .join("|")
    : "";
  // biome-ignore lint/correctness/useExhaustiveDependencies: Keyed on what would be welcomed, not on Today's lights, which are new objects on every read.
  useEffect(() => {
    if (welcomeKeys === "") return;
    let current = true;
    const keys = welcomeKeys.split("|");
    void Promise.all(keys.map(async (key) => ((await readFlag(key)) ? key : null))).then(
      async (seenKeys) => {
        if (!current) return;
        const seen = new Set(seenKeys.filter((key): key is string => key !== null));
        const fresh = lightsToWelcome(today.lights, portraitFamily, seen);
        if (fresh.length === 0) return;
        await Promise.all(fresh.map((light) => writeFlag(lightOnKey(portraitFamily, light))));
        if (current) setWelcome(fresh);
      },
    );
    return () => {
      current = false;
    };
  }, [welcomeKeys]);
  // `/?lighton=1` plays it again, as holding her lit window does.
  const replayLight = (light: TodayLight) => {
    if (light.notOkayAt === undefined) setWelcome([light]);
  };
  const replayed = useRef(false);
  useEffect(() => {
    if (lighton !== "1" || replayed.current) return;
    const lit = lightsToWelcome(today.lights, "", new Set());
    if (lit.length === 0) return;
    replayed.current = true;
    setWelcome(lit);
  }, [lighton, today.lights]);
  const inbox = useInbox({
    today,
    familyId: familyId ?? "",
    push,
    onQuiet: mayOpen
      ? (memberId) => {
          const light = today.lights.find((one) => one.memberId === memberId);
          if (light !== undefined) openQuiet(light);
        }
      : undefined,
  });
  const feedback = useAskOutcome();
  const outcome = feedback.outcome?.familyId === familyId ? feedback.outcome : null;
  const outcomeRecipient = outcome?.recipient ?? "";
  const date =
    outcome?.date === null || outcome?.date === undefined ? "" : localDayMonth(outcome.date);
  const focused = selectedLight(today.lights, selectedParent) ?? selectedLight(today.lights);
  const focusedExchange = today.exchanges.find(
    (exchange) => exchange.recipientId === focused?.memberId && exchange.answer !== undefined,
  );
  // While her answer is awaited, the portrait shows what went out to her that morning.
  const waitingExchange =
    focusedExchange === undefined
      ? today.exchanges.find(
          (exchange) =>
            exchange.recipientId === focused?.memberId &&
            exchange.answer === undefined &&
            exchange.ask !== undefined,
        )
      : undefined;
  const portraitExchange = focusedExchange ?? waitingExchange;
  const target = focused ?? askRecipient(today.lights);
  // Her family's first days (founder, 3 November 2026): until she has answered a first morning,
  // Today leads with what happens next, not with empty rooms.
  const answeredFirst =
    target !== undefined &&
    (target.connectionDays?.some((connection) => connection.hasMessage) === true ||
      today.exchanges.some(
        (exchange) => exchange.recipientId === target.memberId && exchange.answer !== undefined,
      ));
  const firstDays =
    !day.loading &&
    !trouble &&
    !noAccount &&
    !noFamily &&
    target !== undefined &&
    showsFirstDays({ invited: target.invited === true, answered: answeredFirst });
  const recipient = target?.displayName ?? t({ comment: "stands in for her name", message: "her" });

  return (
    <View style={{ flex: 1, backgroundColor: palette.bg }}>
      <MorningLight />
      <Animated.ScrollView
        refreshControl={<RefreshControl refreshing={pull.refreshing} onRefresh={pull.refresh} />}
        onScroll={band.onScroll}
        scrollEventThrottle={16}
        style={{ backgroundColor: "transparent" }}
        contentContainerStyle={{
          paddingTop: insets.top + space.xl,
          paddingBottom: space.xxxl,
          paddingHorizontal: space.margin,
          gap: space.xl,
        }}
      >
        <View style={{ gap: space.s }}>
          <TodayHeader
            unread={inbox.unread}
            onBell={() => {
              inbox.markSeen();
              setInboxOpen(true);
            }}
          />
        </View>
        {today.lights
          .filter((light) => light.notOkayAt !== undefined)
          .map((light) => (
            <NotOkayFollowUp
              key={light.memberId}
              light={light}
              familyId={familyId}
              example={!live && example === "not-okay"}
            />
          ))}
        <FamilyWindows
          familyId={portraitFamily}
          lights={today.lights}
          selected={focused}
          onSelect={setSelectedParent}
          onQuiet={mayOpen ? (light) => openQuiet(light) : undefined}
          onReplay={replayLight}
        />
        <FamilyChooser day={day} />
        {day.loading ? <LoadingShapes label={t`Loading your family’s morning`} /> : null}
        {focused === undefined || focused.notOkayAt !== undefined ? null : (
          <TodayAnswer
            key={focused.memberId}
            selected={focused}
            familyId={familyId}
            portraitFamily={portraitFamily}
            exchange={portraitExchange}
            {...(portraitExchange === undefined ? {} : { askedLine: askedLine(portraitExchange) })}
            onChat={() =>
              router.push({ pathname: "/conversation", params: { recipient: focused.memberId } })
            }
            {...(canAsk(focused)
              ? {
                  onAsk: () =>
                    router.push({ pathname: "/ask", params: { recipient: focused.memberId } }),
                }
              : {})}
            askDisabled={apiConfigured() && !live}
            {...(focused.state === "quiet" && mayOpen ? { onQuiet: () => openQuiet(focused) } : {})}
            stale={trouble || day.stale === true}
          />
        )}
        {/* Her family's first days lead, straight under her window: what happens next, and the one
          thing to do now (founder, 3 November 2026). */}
        {firstDays && target !== undefined ? (
          <FirstDaysGuide
            name={recipient}
            invited={target.invited === true}
            askedForTomorrow={today.tomorrow.some(
              (turn) => turn.recipientId === target.memberId && turn.asked !== undefined,
            )}
            answered={answeredFirst}
            onAsk={
              canAsk(target) && !(apiConfigured() && !live)
                ? () => router.push({ pathname: "/ask", params: { recipient: target.memberId } })
                : undefined
            }
            onInvitation={() =>
              router.push({ pathname: "/parent-settings", params: { member: target.memberId } })
            }
          />
        ) : null}
        {firstDays && target !== undefined ? <FindYourWay name={recipient} /> : null}
        {/* What she said is coming up (a doctor's visit, a trip), right under her answer: it is this
          week's, and it asks the reader to act, so it leads the page instead of closing it
          (founder, 26 October 2026). Memories stays the keepsake shelf. */}
        {capabilities?.memory === true || demoDataAllowed(apiConfigured(), accountsConfigured()) ? (
          <RemindersCard familyId={familyId} />
        ) : null}
        {/* What she said she needs (ADR-63), for one of her family to take care of with one tap:
          it asks the reader to act this week, so it sits with Coming up, above setup. */}
        {capabilities?.care === true || demoDataAllowed(apiConfigured(), accountsConfigured()) ? (
          <CareCard familyId={familyId} />
        ) : null}
        {/* Her words come straight after her window; adding her photo is setup, so it waits below
          them instead of standing between the reader and her answer (Refactoring UI: hierarchy). */}
        {needsContact ||
        focused === undefined ||
        !(live || demoDataAllowed(apiConfigured(), accountsConfigured())) ? null : (
          <ParentPhotoNudge
            key={`photo-${focused.memberId}`}
            familyId={portraitFamily}
            memberId={focused.memberId}
            name={focused.displayName}
          />
        )}
        {noAccount || noFamily ? (
          <Words variant="body" tone="ink2">
            <Trans>Setting up your family…</Trans>
          </Words>
        ) : trouble ? (
          <Words variant="body" tone="ink2">
            <Trans>Today could not be reached just now.</Trans>
          </Words>
        ) : null}
        {trouble ? <SecondaryButton label={t`Try again`} onPress={day.refresh} /> : null}
        {outcome === null ? null : (
          <Card>
            <Words variant="bodyMedium">
              {outcome.demo
                ? t`You tried an example ask. No message was sent.`
                : outcome.date === null
                  ? t`Your ask for ${outcomeRecipient} is waiting for an available morning.`
                  : t`Your ask for ${outcomeRecipient} is ready for ${date}.`}
            </Words>
            {outcome.demo ? null : (
              <Words variant="caption" tone="ink2">
                <Trans>It has been accepted. Delivery happens in the parent's morning.</Trans>
              </Words>
            )}
            <SecondaryButton label={t`Dismiss`} onPress={() => feedback.remember(null)} />
          </Card>
        )}
        {!day.loading &&
        !trouble &&
        !noAccount &&
        !noFamily &&
        !firstDays &&
        today.exchanges.length === 0 ? (
          <Card>
            {target?.state === "paused" ? (
              <Words variant="body">
                <Trans>
                  {recipient} has paused their mornings. They can start again in Vela's chat when
                  they are ready.
                </Trans>
              </Words>
            ) : target === undefined ? (
              <>
                <Words variant="body">
                  <Trans>Your family's first parent connection is still being set up.</Trans>
                </Words>
                <SecondaryButton
                  label={t`Go to Settings`}
                  onPress={() => router.push("/settings")}
                />
              </>
            ) : (
              <Words variant="body">
                <Trans>
                  The next morning will appear here once it arrives. You can get an ask ready now.
                </Trans>
              </Words>
            )}
          </Card>
        ) : null}
        {today.lights.flatMap((light) =>
          light.unreachableOn === undefined
            ? []
            : [<LostLine key={`lost:${light.memberId}`} light={light} />],
        )}
        {today.lights.flatMap((light) =>
          light.awayId === undefined ? [] : [<AwayLine key={light.memberId} light={light} />],
        )}
        {today.exchanges.length === 0 ? null : (
          <View style={{ gap: space.m }}>
            <SectionTitle
              title={t`Today with the family`}
              link={t`All memories`}
              onLink={() => router.push("/exchanges")}
            />
            <FamilyFeed
              exchanges={today.exchanges}
              lights={today.lights}
              familyId={familyId}
              portraitFamily={portraitFamily}
              heroId={portraitExchange?.id}
              askedLine={askedLine}
              focusedName={recipient}
              onTalk={(memberId) =>
                router.push({ pathname: "/conversation", params: { recipient: memberId } })
              }
            />
          </View>
        )}
        {today.tomorrow
          .filter((turn) => focused === undefined || turn.recipientId === focused.memberId)
          .map((turn) => (
            <TomorrowCard key={turn.recipientId} tomorrow={turn} />
          ))}
        {focused === undefined ? null : <WeekWindowsCard light={focused} />}
        {focused !== undefined || target === undefined || !canAsk(target) ? null : (
          <SecondaryButton
            label={t`Ask ${recipient} something`}
            disabled={apiConfigured() && !live}
            onPress={() =>
              router.push({ pathname: "/ask", params: { recipient: target.memberId } })
            }
          />
        )}
        {quietOpen && liveQuiet.trouble && notice === undefined ? (
          <Words variant="body" tone="ink2">
            <Trans>
              The quiet notice could not be reached just now. Contact your parent directly if you
              are concerned.
            </Trans>
          </Words>
        ) : null}
        {notice === undefined ? null : (
          <QuietNoticeSheet
            notice={notice}
            visible={quietOpen && (live ? openEventId !== undefined : quiet !== undefined)}
            onFine={() => {
              if (live) liveQuiet.settle("fine");
              else setResolution("fine");
            }}
            onWait={() => {
              if (live) liveQuiet.settle("wait");
              else setResolution("wait");
            }}
            onAskToLookIn={(contactId) => {
              if (live) liveQuiet.askToLookIn(contactId);
              else setDemoAsked((earlier) => [...earlier, contactId]);
            }}
            asking={live && liveQuiet.asking}
            settling={live && liveQuiet.settling}
            callingNumber={calling.number ?? undefined}
            trouble={live && liveQuiet.trouble}
            usefulFailed={live && liveQuiet.usefulFailed}
            onUseful={(value) => {
              if (live) liveQuiet.markUseful(value);
              else setDemoUseful(value);
            }}
            onClose={() => {
              setQuietOpen(false);
              setOpenEventId(undefined);
              setFromTap(false);
            }}
          />
        )}
        <InboxSheet items={inbox.items} visible={inboxOpen} onClose={() => setInboxOpen(false)} />
      </Animated.ScrollView>
      <StatusBand y={band.y} />
      {welcome.length === 0 || needsContact ? null : (
        <LightOnMoment lights={welcome} familyId={portraitFamily} onDone={() => setWelcome([])} />
      )}
    </View>
  );
}

/** Her away on Today (spec §8): what it is, and "She's back", which any member may tap. */
function AwayLine({ light }: { light: TodayLight }) {
  const { t } = useLingui();
  const { familyId } = useToday();
  const { end } = useAway(familyId);
  const name = light.displayName;
  const day = light.awayUntil;
  return (
    <Card>
      <Words variant="body" tone="ink2">
        {day === undefined ? (
          <Trans>
            {name} is away until she's back. Her mornings still come; nobody is told they went
            quiet.
          </Trans>
        ) : (
          <Trans>
            {name} is away until {day}. Her mornings still come; nobody is told they went quiet.
          </Trans>
        )}
      </Words>
      <SecondaryButton
        label={end.isPending ? t`Saving…` : t`${name} is back`}
        disabled={end.isPending}
        onPress={() => {
          if (light.awayId !== undefined) end.mutate(light.awayId);
        }}
      />
      {end.isError ? (
        <Words variant="body" tone="ink2">
          <Trans>That change did not go through. Try again.</Trans>
        </Words>
      ) : null}
    </Card>
  );
}

/**
 * Vela can no longer reach her on her messenger (spec §19, "we lost Mom's Telegram"): she blocked
 * Vela's chat or left it. Her light waits without a quiet notice. What brings her back is hers to
 * do, so the card says what the family can ask of her, or offers her own phone instead.
 */
function LostLine({ light }: { light: TodayLight }) {
  const name = light.displayName;
  const channel = light.unreachableOn;
  return (
    <Card>
      <Words variant="bodyMedium">
        <Trans>
          Vela cannot reach {name} on {channel}
        </Trans>
      </Words>
      <Words variant="body" tone="ink2">
        <Trans>
          She may have blocked Vela's chat or changed phones. Until then her mornings cannot reach
          her, and nobody is told they went quiet. Ask her to open Vela's chat on {channel} and tap
          Start or Unblock, and her mornings come back.
        </Trans>
      </Words>
    </Card>
  );
}

/** "Take it back" under the reader's own ask, until her morning is prepared (spec §19). */
function WithdrawLink({ exchangeId }: { exchangeId: string }) {
  const account = useAccount();
  const queries = useQueryClient();
  const keyFor = useIdempotencyKey("withdraw");
  const withdraw = useMutation({
    mutationFn: async () => withdrawAsk(exchangeId, keyFor({ exchangeId }), await account.token()),
    onSettled: async () => {
      await queries.invalidateQueries({ queryKey: ["today"] });
    },
  });
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={hitSlop}
      disabled={withdraw.isPending}
      onPress={() => withdraw.mutate()}
    >
      <Words variant="button" tone="action">
        {withdraw.isError ? (
          <Trans>Her morning already holds it.</Trans>
        ) : (
          <Trans>Take it back</Trans>
        )}
      </Words>
    </Pressable>
  );
}
