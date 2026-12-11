export function getVisiblePages(currentPage, totalPages) {
  const total = Math.max(1, totalPages);
  const current = Math.min(Math.max(1, currentPage), total);
  if (total <= 25) return Array.from({ length: total }, (_, index) => index + 1);

  let start;
  let end;
  if (current <= 4) {
    start = 2;
    end = 4;
  } else if (current >= total - 3) {
    start = total - 3;
    end = total - 1;
  } else {
    start = current - 1;
    end = current + 1;
  }

  return [
    1,
    ...(start > 2 ? ['start-ellipsis'] : []),
    ...Array.from({ length: end - start + 1 }, (_, index) => start + index),
    ...(end < total - 1 ? ['end-ellipsis'] : []),
    total
  ];
}
