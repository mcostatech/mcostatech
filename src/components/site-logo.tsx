/* eslint-disable @next/next/no-img-element -- SVGs locais, servidos diretamente. */

export function SiteLogo({ href = "#inicio" }: { href?: string }) {
  return (
    <a className="logo" href={href} aria-label="MCosta Tech — início">
      <img
        className="logo__img show-on-light"
        src="/assets/logo-tema-claro.svg"
        alt="MCosta Tech"
        width="132"
        height="28"
      />
      <img
        className="logo__img show-on-dark"
        src="/assets/logo-tema-escuro.svg"
        alt="MCosta Tech"
        width="132"
        height="28"
      />
    </a>
  );
}
