export declare const repoRoot: string;
export declare const FEATURES: Readonly<Record<string, string>>;
export declare const FALLBACK: string;
export declare function featureFor(
  path: string,
  features?: Readonly<Record<string, string>>,
): string;
export declare function projectRootFrom(dir: string): string;
export declare function storyFor(path: string, describe: string | undefined): string;
export declare function addLabels(
  result: { labels: { name: string; value: string }[] },
  base: string,
): void;
export declare function allureReporters(base?: string[]): { reporters?: string[] };
declare const PokeAllureReporter: new () => object;
export default PokeAllureReporter;
