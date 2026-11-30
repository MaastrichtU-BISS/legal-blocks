/** Whether this person has connected their Zenodo account. */
export default defineEventHandler((event) => forwardMlOperation(event, "/api/publishing/token"));
