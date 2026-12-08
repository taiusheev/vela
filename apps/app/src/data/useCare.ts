import { t } from "@lingui/core/macro";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ApiCare, ApiCareNeed, CareActionInput, CareShop } from "@vela/contracts";
import { useState } from "react";
import { Linking } from "react-native";
import { actOnCare, apiConfigured, askCare, fetchCare } from "../api/client.ts";
import { useIdempotencyKey } from "../api/idempotency.ts";
import { accountsConfigured, useAccount } from "../auth/clerk.tsx";
import { demoDataAllowed } from "./live-state.ts";

export type CareTap = Exclude<CareActionInput["action"], "shop">;

export interface CareView {
  care: ApiCare;
  /** Opens the shop's own page on this phone, then records which shop it was. */
  openShop(need: ApiCareNeed, shop: CareShop, url: string): void;
  act(needId: string, action: CareTap): void;
  ask(memberId: string): void;
  busy: boolean;
  failed: boolean;
}

const EMPTY: ApiCare = { parents: [], needs: [], done: [] };

/**
 * Care on Today (ADR-63): the needs Vela noticed in her words, for her family to take care of.
 * Vela never orders or pays: a shop opens on the reader's own phone. In the example family one
 * need shows what the card does, kept on this screen only.
 */
export function useCare(familyId: string | undefined): CareView {
  const example = useExampleCare();
  const account = useAccount();
  const queries = useQueryClient();
  const actKey = useIdempotencyKey("care-action");
  const askKey = useIdempotencyKey("care-ask");
  const live = apiConfigured() && account.signedIn && familyId !== undefined;
  const read = useQuery({
    queryKey: ["care", familyId],
    enabled: live,
    queryFn: async () => fetchCare(familyId ?? "", await account.token()),
  });
  const again = async () => {
    await queries.invalidateQueries({ queryKey: ["care", familyId] });
  };
  const act = useMutation({
    mutationFn: async ({ needId, input }: { needId: string; input: CareActionInput }) =>
      actOnCare(needId, input, actKey({ needId, ...input }), await account.token()),
    onSuccess: again,
  });
  const ask = useMutation({
    mutationFn: async (memberId: string) =>
      askCare(familyId ?? "", memberId, askKey({ memberId }), await account.token()),
    onSuccess: again,
  });
  if (demoDataAllowed(apiConfigured(), accountsConfigured())) return example;
  return {
    care: read.data ?? EMPTY,
    openShop: (need, shop, url) => {
      void Linking.openURL(url);
      act.mutate({ needId: need.id, input: { action: "shop", shop } });
    },
    act: (needId, action) => act.mutate({ needId, input: { action } }),
    ask: (memberId) => ask.mutate(memberId),
    busy: act.isPending || ask.isPending,
    failed: act.isError || ask.isError,
  };
}

/** The example family's one need, kept on this screen only: nothing is sent, opened or saved. */
function useExampleCare(): CareView {
  const [state, setState] = useState<"open" | "shopped" | CareTap>("open");
  const [asked, setAsked] = useState(false);
  const name = t`Mom`;
  const need: ApiCareNeed = {
    id: "00000000-0000-7000-8000-00000000ca7e",
    about_member_id: "00000000-0000-7000-8000-000000000001",
    about_name: name,
    kind: "groceries",
    line: t`Needs rice`,
    quote: t`The rice is almost gone, I'll get some when it stops raining.`,
    noticed_at: new Date(Date.now() - 3 * 3_600_000).toISOString(),
    passed_by_name: null,
    opened_shop: state === "shopped" ? "pxgo" : null,
    shops: [
      { shop: "pxgo", url: "https://shop.pxgo.com.tw/mweb/" },
      { shop: "momo", url: "https://m.momoshop.com.tw/" },
    ],
    thanks_preview: t`Mom, the rice is on its way. — Anna`,
  };
  const handled = state !== "open" && state !== "shopped";
  return {
    care: {
      // Dad has not been asked yet, so the card shows what asking looks like.
      parents: [
        {
          member_id: "00000000-0000-7000-8000-000000000002",
          name: t`Dad`,
          state: asked ? "asked" : "none",
          can_ask: !asked,
        },
      ],
      needs: handled ? [] : [need],
      done: handled
        ? [
            {
              id: need.id,
              about_name: name,
              kind: need.kind,
              line: need.line,
              status: state === "done" ? "done" : state === "call" ? "calling" : "not_needed",
              by_name: t`You`,
              at: new Date().toISOString(),
            },
          ]
        : [],
    },
    openShop: () => setState("shopped"),
    act: (_needId, action) => setState(action === "sibling" ? "open" : action),
    ask: () => setAsked(true),
    busy: false,
    failed: false,
  };
}
