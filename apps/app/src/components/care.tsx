import { Trans, useLingui } from "@lingui/react/macro";
import type { ApiCareDone, ApiCareNeed, ApiCareParent, CareShop } from "@vela/contracts";
import { View } from "react-native";
import { quoted, weekday } from "../data/format.ts";
import { type CareView, useCare } from "../data/useCare.ts";
import { usePalette } from "../theme/theme.tsx";
import { radius, space, type } from "../theme/tokens.ts";
import { BrandIcon } from "./brand/icon.tsx";
import { Text } from "./scaled-text.tsx";
import { Card, Eyebrow, PrimaryButton, SecondaryButton, TextButton, Words } from "./ui.tsx";

/** "Open PX Go": each shop's button, its brand name kept as the shop writes it. */
function useOpenShopLabel(): (shop: CareShop) => string {
  const { t } = useLingui();
  return (shop) => {
    switch (shop) {
      case "pxgo":
        return t`Open PX Go`;
      case "momo":
        return t`Open momo`;
      case "foodpanda":
        return t`Open foodpanda`;
      case "line_go":
        return t`Open LINE GO`;
    }
  };
}

/**
 * Care on Today (ADR-63). Her own words lead each need, set in the book face with an amber rule
 * beside them, the colour that means "she said" across the app; the line under them says what it
 * comes to. The shops' own pages open on the reader's phone (Vela never orders or pays). "Done,
 * tell her" is the one filled button; the rest are quiet.
 *
 * Refactoring UI: hierarchy first (her words, then the actions, then who else could); one primary
 * per area; label and value combined ("Anna said a sibling will"); accent border, not a box.
 */
export function CareCard({ familyId }: { familyId: string | undefined }) {
  const view = useCare(familyId);
  const { needs, done, parents } = view.care;
  const askable = parents.filter((parent) => parent.can_ask);
  const waiting = parents.filter((parent) => parent.state === "asked");
  if (needs.length === 0 && done.length === 0 && askable.length === 0 && waiting.length === 0) {
    return null;
  }
  return (
    <Card style={{ gap: space.xl }}>
      {needs.map((need) => (
        <NeedBlock key={need.id} need={need} view={view} />
      ))}
      {askable.map((parent) => (
        <AskBlock key={parent.member_id} parent={parent} view={view} />
      ))}
      {waiting.map((parent) => (
        <Waiting key={parent.member_id} name={parent.name} />
      ))}
      {done.length > 0 ? <DoneList done={done} /> : null}
      {view.failed ? (
        <Words variant="caption" tone="error">
          <Trans>That did not go through. Try again in a moment.</Trans>
        </Words>
      ) : null}
    </Card>
  );
}

function NeedBlock({ need, view }: { need: ApiCareNeed; view: CareView }) {
  const { t } = useLingui();
  const palette = usePalette();
  const openShopLabel = useOpenShopLabel();
  const name = need.about_name;
  const line = need.line;
  const day = weekday(need.noticed_at);
  const passer = need.passed_by_name;
  const thanks = need.thanks_preview;
  return (
    <View style={{ gap: space.l }} testID="care-need">
      <Eyebrow>
        <Trans>
          {name} mentioned · {day}
        </Trans>
      </Eyebrow>
      <View
        style={{
          borderLeftWidth: 3,
          borderLeftColor: palette.light,
          paddingLeft: space.l,
          gap: space.s,
        }}
      >
        <Text style={[type.preview, { color: palette.ink }]}>{quoted(need.quote)}</Text>
        <Words variant="bodyMedium" tone="ink2">
          {line}
        </Words>
      </View>
      {passer === null ? null : (
        <Words variant="caption" tone="ink2">
          <Trans>{passer} said a sibling will take care of it.</Trans>
        </Words>
      )}
      {need.shops.length === 0 ? null : (
        <View style={{ gap: space.s }}>
          {/* Side by side, so two shops read as one choice rather than two more steps. */}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.s }}>
            {need.shops.map((link) => (
              <View key={link.shop} style={{ flexGrow: 1, flexBasis: 140 }}>
                <SecondaryButton
                  icon="arrow"
                  label={openShopLabel(link.shop)}
                  hint={t`Opens the shop on your phone. You order and pay there.`}
                  disabled={view.busy}
                  onPress={() => view.openShop(need, link.shop, link.url)}
                />
              </View>
            ))}
          </View>
          <Words variant="caption" tone="ink3">
            <Trans>You order and pay in the shop. Vela never sees it.</Trans>
          </Words>
        </View>
      )}
      <View style={{ gap: space.s }}>
        <PrimaryButton
          icon="heart"
          label={t`Done, tell ${name}`}
          disabled={view.busy}
          onPress={() => view.act(need.id, "done")}
        />
        <View
          style={{
            backgroundColor: palette.lightSoft,
            borderRadius: radius.card,
            paddingVertical: space.s,
            paddingHorizontal: space.m,
          }}
        >
          <Text style={[type.caption, { color: palette.lightInk }]}>
            <Trans>
              {name} will read: {thanks}
            </Trans>
          </Text>
        </View>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.xs }}>
        <TextButton
          icon="call"
          label={t`I'll call ${name}`}
          disabled={view.busy}
          onPress={() => view.act(need.id, "call")}
        />
        {passer === null ? (
          <TextButton
            label={t`A sibling will`}
            disabled={view.busy}
            onPress={() => view.act(need.id, "sibling")}
          />
        ) : null}
        <TextButton
          label={t`Not needed`}
          disabled={view.busy}
          onPress={() => view.act(need.id, "not_needed")}
        />
      </View>
    </View>
  );
}

function AskBlock({ parent, view }: { parent: ApiCareParent; view: CareView }) {
  const { t } = useLingui();
  const name = parent.name;
  return (
    <View style={{ gap: space.m }}>
      <Eyebrow>
        <Trans>Everyday needs</Trans>
      </Eyebrow>
      <Words variant="body">
        <Trans>
          When {name} mentions an everyday need, like rice running low or a ride to the market, Vela
          can show it here so one of you takes care of it. Only family sees it.
        </Trans>
      </Words>
      <SecondaryButton
        icon="chat"
        label={t`Ask ${name} first`}
        hint={t`Vela asks in ${name}'s own chat. Nothing is noticed until ${name} says yes.`}
        disabled={view.busy}
        onPress={() => view.ask(parent.member_id)}
      />
    </View>
  );
}

function Waiting({ name }: { name: string }) {
  return (
    <Words variant="caption" tone="ink2">
      <Trans>
        Vela asked {name} about noticing everyday needs. Nothing is noticed until {name} says yes.
      </Trans>
    </Words>
  );
}

function DoneList({ done }: { done: readonly ApiCareDone[] }) {
  const palette = usePalette();
  return (
    <View style={{ gap: space.s }}>
      <Eyebrow>
        <Trans>Taken care of</Trans>
      </Eyebrow>
      {done.map((row) => (
        <View key={row.id} style={{ flexDirection: "row", gap: space.m, alignItems: "flex-start" }}>
          <View style={{ paddingTop: 2 }}>
            <BrandIcon
              name={row.status === "done" ? "check" : row.status === "calling" ? "call" : "minus"}
              color={row.status === "done" ? palette.lightDeep : palette.ink3}
              size={18}
              strokeWidth={2}
            />
          </View>
          <View style={{ flex: 1 }}>
            <DoneLine row={row} />
          </View>
        </View>
      ))}
    </View>
  );
}

function DoneLine({ row }: { row: ApiCareDone }) {
  const { t } = useLingui();
  const who = row.by_name ?? t`Someone`;
  const name = row.about_name;
  const line = row.line ?? "";
  const day = weekday(row.at);
  if (row.status === "declined") {
    return (
      <Words variant="caption" tone="ink2">
        <Trans>
          {name} said there was no need · {day}
        </Trans>
      </Words>
    );
  }
  if (row.status === "not_needed") {
    return (
      <Words variant="caption" tone="ink2">
        <Trans>
          {line}: not needed · {day}
        </Trans>
      </Words>
    );
  }
  if (row.status === "calling") {
    return (
      <Words variant="caption">
        <Trans>
          {line}: {who} is calling {name} · {day}
        </Trans>
      </Words>
    );
  }
  return (
    <Words variant="caption">
      <Trans>
        {line}: {who} took care of it · {day}
      </Trans>
    </Words>
  );
}
