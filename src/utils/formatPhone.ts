// Web sitesindeki telefon kutusuyla aynı: yazarken "5XX XXX XX XX" biçimine sokar, baştaki
// 0 ya da 90 atılır. "+" ile başlayan yurt dışı numarası gruplanmaz.
export const formatPhone = (value: string) => {
  if (value.trimStart().startsWith("+")) {
    return `+${value.replace(/\D/g, "").slice(0, 15)}`;
  }
  const digits = value
    .replace(/\D/g, "")
    .replace(/^(0|90)+/, "")
    .slice(0, 10);
  return [
    digits.slice(0, 3),
    digits.slice(3, 6),
    digits.slice(6, 8),
    digits.slice(8, 10),
  ]
    .filter(Boolean)
    .join(" ");
};
