/** Deposits one dataset or model under this person's own Zenodo account. */
export default defineEventHandler((event) => forwardMlOperation(event, "/api/publishing/publish"));
