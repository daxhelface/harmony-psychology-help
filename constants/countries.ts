import englishLocale from "i18n-iso-countries/langs/en.json";

export type CountryOption = {
  code: string;
  name: string;
};

export const COUNTRY_OPTIONS: CountryOption[] = Object.entries(
  englishLocale.countries,
)
  .filter(([code]) => code.length === 2)
  .map(([code, name]) => ({
    code,
    name: Array.isArray(name) ? name[0] : name,
  }))
  .sort((left, right) => left.name.localeCompare(right.name));

export function getCountryName(code?: string | null): string {
  return COUNTRY_OPTIONS.find((country) => country.code === code)?.name ?? "";
}
