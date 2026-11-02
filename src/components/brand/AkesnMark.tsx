import akesnLogo from "@/assets/akesn-logo.png.asset.json";

// Official AKESN logo (infinity mark above wordmark), cut from the master
// artwork with its original proportions. Used on dark footers only.
export function AkesnBrand() {
  return (
    <span className="opening-akesn" dir="ltr">
      <img src={akesnLogo.url} alt="AKESN" className="opening-akesn-logo" width={804} height={684} loading="lazy" />
    </span>
  );
}
