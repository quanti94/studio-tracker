import { hasSession } from "@/lib/auth";

type NbpTable = { effectiveDate: string; rates: { code: string; mid: number }[] }[];

export async function GET() {
  if (!(await hasSession())) return Response.json({ error: "Zaloguj się ponownie." }, { status: 401 });
  try {
    const response = await fetch("https://api.nbp.pl/api/exchangerates/tables/a/?format=json", {
      next: { revalidate: 3600 }, signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error("NBP HTTP error");
    const table = (await response.json() as NbpTable)[0];
    const usd = table.rates.find((rate) => rate.code === "USD")?.mid;
    const eur = table.rates.find((rate) => rate.code === "EUR")?.mid;
    const gbp = table.rates.find((rate) => rate.code === "GBP")?.mid;
    if (!usd || !eur || !gbp || !table.effectiveDate) throw new Error("Invalid NBP table");
    return Response.json({ rates: { "zł": 1, "$": usd, "€": eur, "£": gbp }, date: table.effectiveDate }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return Response.json({ error: "Nie udało się pobrać kursów NBP." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
