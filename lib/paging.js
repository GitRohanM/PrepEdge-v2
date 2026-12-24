/**
 * One page of a list. `shift` is how many rows the reader's own changes added to it or took out since the first page,
 * for example applicants who were moved to another stage. Without it, the next page would skip as many people.
 */
export function pageFrom(searchParams, size) {
  const number = name => parseInt(searchParams.get(name), 10) || 0;
  const page = Math.max(1, number('page'));
  const skip = Math.max(0, (page - 1) * size + number('shift'));
  return {
    page, skip, size,
    pagination: (rows, total) => ({ page, pageSize: size, total, totalPages: Math.ceil(total / size), hasMore: skip + rows.length < total }),
  };
}
