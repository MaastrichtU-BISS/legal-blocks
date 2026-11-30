/** The datasets and trained models this person may publish. */
export default defineEventHandler((event) => forwardMlOperation(event, "/api/publishing/artefacts"));
