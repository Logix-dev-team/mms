/** Where most orders go, listed first. */
const common = ["AE", "SA", "KW", "QA", "BH", "OM"];
const others =
  "AF AL DZ AD AO AG AR AM AU AT AZ BS BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI CV KH CM CA CF TD CL CN CO KM CG CD CR CI HR CU CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT HN HK HU IS IN ID IR IQ IE IL IT JM JP JO KZ KE KI KP KR KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MR MU MX FM MD MC MN ME MA MZ MM NA NR NP NL NZ NI NE NG MK NO PK PW PS PA PG PY PE PH PL PT RO RU RW KN LC VC WS SM ST SN RS SC SL SG SK SI SB SO ZA SS ES LK SD SR SE CH SY TW TJ TZ TH TL TG TO TT TN TR TM TV UG UA GB US UY UZ VU VE VN YE ZM ZW".split(
    " ",
  );

const names = new Intl.DisplayNames("en", { type: "region" });

/** The short forms people use for the two with long names. */
const short: Record<string, string> = { AE: "UAE", SA: "KSA" };

/** The flag emoji of a two-letter code. */
export const flag = (code: string) =>
  String.fromCodePoint(...[...code].map((letter) => 0x1f1e6 + letter.charCodeAt(0) - 65));

/** "UAE – Dubai", or just the part that is known. */
export const regionName = ({ country, city }: { country: string; city: string }) =>
  [country && (short[country] ?? names.of(country)), city].filter(Boolean).join(" – ");

const alsoCalled: Record<string, string[]> = {
  ...Object.fromEntries(Object.entries(short).map(([code, name]) => [code, [name]])),
  GB: ["UK", "England", "Scotland", "Wales"],
  US: ["USA", "America"],
  TR: ["Turkey"],
  NL: ["Holland"],
};

const choice = (code: string) => ({
  value: code,
  label: names.of(code)!,
  icon: flag(code),
  keywords: [code, ...(alsoCalled[code] ?? [])],
});

// Radix doesn't allow an empty value.
const NO_COUNTRY = ":none";
/** A country code as a dropdown value, and back. */
export const toCountryChoice = (code: string) => code || NO_COUNTRY;
export const fromCountryChoice = (value: string) => (value === NO_COUNTRY ? "" : value);

export const countryChoices = [
  { value: NO_COUNTRY, label: "Not set" },
  ...common.map(choice),
  ...others.toSorted((a, b) => names.of(a)!.localeCompare(names.of(b)!, "en")).map(choice),
];
