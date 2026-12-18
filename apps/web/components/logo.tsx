import { cn } from "@/lib/utils";

export const brandName = "Stoklix";

const accent = "#ff6a13";

/** The LX symbol. The L and the arm of the X are orange, and the rest takes the text colour around it. */
const foot = "M0 65 132 201V433Q132 466 162 466H377L485 593H102C40 593 0 550 0 483Z";
const arm = "M548 0H713L528 230 438 129Z";
const cross = "M80 0H268L517 273 374 443H195L324 277ZM528 293 787 593H607L435 403Z";

/** "stokli" in Archivo, as shapes so that it looks the same everywhere. The x is the one from the symbol. */
const letters =
  "M31.5 1.2Q25.9 1.2 20.9 0.2Q15.9 -0.9 12 -2.9Q8.2 -5 5.9 -8Q3.7 -11.1 3.7 -15.2Q3.7 -15.6 3.8 -16Q3.8 -16.4 3.9 -16.7L20 -16.7Q20 -16.5 20 -16.2Q20 -16 20 -15.8Q20 -13.5 21.7 -12.1Q23.3 -10.7 25.9 -10.1Q28.6 -9.5 31.6 -9.5Q34.2 -9.5 36.9 -9.8Q39.6 -10.2 41.5 -11.3Q43.3 -12.3 43.3 -14.4Q43.3 -16.7 41 -17.8Q38.7 -18.9 34.8 -19.5Q30.9 -20.2 26.2 -21Q22.2 -21.7 18.4 -22.8Q14.7 -23.9 11.7 -25.6Q8.7 -27.4 7 -30.2Q5.2 -33 5.2 -37.2Q5.2 -41.7 7.3 -44.9Q9.3 -48.1 13 -50.1Q16.7 -52 21.6 -53Q26.5 -53.9 32.2 -53.9Q37.4 -53.9 42 -53Q46.6 -52.1 50.2 -50.2Q53.8 -48.4 55.8 -45.5Q57.9 -42.7 57.9 -39Q57.9 -38.5 57.9 -38Q57.9 -37.5 57.8 -37.3L41.7 -37.3L41.7 -38Q41.7 -39.8 40.4 -40.9Q39 -42 36.8 -42.6Q34.6 -43.2 31.9 -43.2Q30.5 -43.2 28.7 -43.1Q26.9 -42.9 25.2 -42.4Q23.5 -42 22.4 -41.1Q21.4 -40.3 21.4 -38.9Q21.4 -37.2 23.2 -36.2Q25.1 -35.3 28.3 -34.7Q31.4 -34.2 35.1 -33.5Q39.4 -32.8 43.7 -31.9Q48 -31 51.6 -29.4Q55.1 -27.7 57.3 -24.7Q59.5 -21.6 59.5 -16.6Q59.5 -11.6 57.4 -8.1Q55.3 -4.7 51.5 -2.6Q47.7 -0.6 42.6 0.3Q37.5 1.2 31.5 1.2ZM88.6 1.2Q82.9 1.2 79.1 -0.4Q75.3 -2 73.5 -5.4Q71.6 -8.7 71.6 -14L71.6 -41L63.2 -41L63.2 -52.7L72.2 -52.7L75.4 -68.2L87.9 -68.2L87.9 -52.7L100.1 -52.7L100.1 -41L87.9 -41L87.9 -17.1Q87.9 -13.9 89.2 -12.2Q90.5 -10.6 94.3 -10.6L100.1 -10.6L100.1 -0.5Q98.8 -0.1 96.7 0.3Q94.6 0.8 92.5 1Q90.3 1.2 88.6 1.2ZM136.2 1.2Q126.6 1.2 119.8 -1.8Q112.9 -4.9 109.2 -11Q105.5 -17.1 105.5 -26.4Q105.5 -35.7 109.2 -41.8Q112.9 -47.9 119.8 -50.9Q126.6 -53.9 136.2 -53.9Q145.8 -53.9 152.7 -50.9Q159.6 -47.9 163.3 -41.8Q166.9 -35.7 166.9 -26.4Q166.9 -17.1 163.3 -11Q159.6 -4.9 152.7 -1.8Q145.8 1.2 136.2 1.2ZM136.2 -10.6Q141 -10.6 144.1 -12.3Q147.2 -14 148.7 -17.2Q150.2 -20.5 150.2 -25.1L150.2 -27.7Q150.2 -32.3 148.7 -35.5Q147.2 -38.8 144.1 -40.5Q141 -42.1 136.2 -42.1Q131.4 -42.1 128.3 -40.5Q125.2 -38.8 123.7 -35.5Q122.2 -32.3 122.2 -27.7L122.2 -25.1Q122.2 -20.5 123.7 -17.2Q125.2 -14 128.3 -12.3Q131.4 -10.6 136.2 -10.6ZM175.3 0L175.3 -72.4L191.6 -72.4L191.6 -30.9L213 -52.7L232.6 -52.7L212.3 -31.8L233.3 0L214.4 0L200.7 -21.6L191.6 -14L191.6 0ZM238.7 0L238.7 -72.4L255 -72.4L255 0ZM265.7 -60.2L265.7 -72.4L282 -72.4L282 -60.2ZM265.7 0L265.7 -52.7L282 -52.7L282 0Z";

/** The symbol and the name. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 483 91" role="img" aria-label={brandName} className={cn("h-8 w-auto", className)}>
      <g transform="scale(.1214)">
        <path d={foot + arm} fill={accent} />
        <path d={cross} fill="currentColor" />
      </g>
      <path d={letters} fill="currentColor" transform="translate(112 72)" />
      <g transform="translate(389 19.3) scale(.119)">
        <path d={arm} fill={accent} />
        <path d={cross} fill="currentColor" />
      </g>
    </svg>
  );
}

/** The symbol alone, for small squares. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 787 593" aria-hidden className={className}>
      <path d={foot + arm} fill={accent} />
      <path d={cross} fill="currentColor" />
    </svg>
  );
}

/** The name alone, without the symbol, for very large uses. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <svg viewBox="112 0 371 91" role="img" aria-label={brandName} className={cn("h-8 w-auto", className)}>
      <path d={letters} fill="currentColor" transform="translate(112 72)" />
      <g transform="translate(389 19.3) scale(.119)">
        <path d={arm + cross} fill="currentColor" />
      </g>
    </svg>
  );
}
