import { runCSPMathTests } from './cspMath.test';
import { runFreeTierTests } from './freeTier.test';
import { runPaywallTests } from './paywall.test';

async function main() {
  await runFreeTierTests();
  runPaywallTests();
  runCSPMathTests();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
