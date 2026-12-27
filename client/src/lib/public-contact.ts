import "server-only";

// Only publish explicit visitor-facing values. Never fall back to account data.
function profile(value: string | undefined, host: string) {
  if (!value) return;
  try {
    const url = new URL(value.trim());
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port ||
      ![host, "www." + host].includes(url.hostname) ||
      !url.pathname.replaceAll("/", "")
    )
      return;
    return url.href;
  } catch {
    return;
  }
}

export function publicContact() {
  const email = process.env.SW_CONTACT_EMAIL?.trim() ?? "mdnimurhossenovi@gmail.com";
  const phone = process.env.SW_CONTACT_PHONE?.trim() ?? "01718712752";
  const digits = phone.replace(/[ ().-]/g, "");
  const number = /^01[3-9]\d{8}$/.test(digits) ? "+880" + digits.slice(1) : digits;
  const profiles = [
    [
      "Facebook",
      profile(
        process.env.SW_FACEBOOK_URL ?? "https://www.facebook.com/Naihossovi/",
        "facebook.com",
      ),
    ],
    ["Instagram", profile(process.env.SW_INSTAGRAM_URL, "instagram.com")],
    [
      "LinkedIn",
      profile(
        process.env.SW_LINKEDIN_URL ?? "https://www.linkedin.com/in/md-nimur-hossen-ovi-o47/",
        "linkedin.com",
      ),
    ],
    ["YouTube", profile(process.env.SW_YOUTUBE_URL, "youtube.com")],
    ["X", profile(process.env.SW_X_URL, "x.com")],
  ] as const;
  return {
    email: /^[a-z0-9_+.-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email) ? email : undefined,
    phone: /^\+?\d{7,15}$/.test(number) ? { label: phone, href: "tel:" + number } : undefined,
    profiles: profiles.flatMap(([name, href]) => (href ? [{ name, href }] : [])),
  };
}
