/** Forgets this person's Zenodo token. */
export default defineEventHandler((event) => forwardMlOperation(event, "/api/publishing/token"));
