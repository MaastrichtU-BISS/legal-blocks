/** A first draft of the dataset or model card, for the person to edit and approve. */
export default defineEventHandler((event) => forwardMlOperation(event, "/api/publishing/card-draft"));
