export function pageRange(value: string | undefined, size: number) {
  const requested = Number(value);
  const page = Number.isSafeInteger(requested) && requested > 0 && requested * size <= 2147483647
    ? requested : 1;
  return { page, size, from: (page - 1) * size, to: page * size - 1 };
}
