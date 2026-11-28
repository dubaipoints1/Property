// Same rendered CSS cascade, delivered together on this exact tool URL.
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { transformSalaryCalculatorStyles } from "./home-style-delivery.mjs";
import { inlineExactRouteStyles, STYLE_IDENTITY_TOKEN } from "./programme-style-delivery.mjs";

export const SALARY_CALCULATOR_STYLE_ROUTE = "/salary-transfer/calculator/";
const bodyToken = new RegExp(STYLE_IDENTITY_TOKEN.source +
  "|<noscript\\b[^>]*>[\\s\\S]*?<\\/noscript\\s*>|<astro-island\\b[^>]*>", "gi");

export function inlineSalaryCalculatorStyles(distDir) {
  return inlineExactRouteStyles(distDir, {
    routes: [SALARY_CALCULATOR_STYLE_ROUTE],
    label: "Salary Calculator",
    transform: transformSalaryCalculatorStyles,
    isExpectedBody(body) {
      const tokens = [...body.matchAll(bodyToken)].map(([token]) => token);
      return tokens.filter(token => /^<section\b/i.test(token) && /\sclass="dp-calc-shell"/.test(token)).length === 1 &&
        tokens.filter(token => /^<astro-island\b/i.test(token) &&
          /\scomponent-url="\/_astro\/SalaryTransferCalculator\.[\w-]+\.js"/.test(token)).length === 1;
    },
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  inlineSalaryCalculatorStyles(process.argv[2] ?? path.join(root, "dist"))
    .then(([item]) => console.log(`[salary-calculator-style-delivery] ${item.route} ${item.inlinedCount} exact styles; ${item.cssBytes}B; ${item.fingerprint}`))
    .catch(error => { console.error(`[salary-calculator-style-delivery] ${error.message}`); process.exitCode = 1; });
}
