import { writeFileSync } from "node:fs";
import {
  buildOpenApiDocument,
  OPENAPI_FILE_PATH,
  serializeOpenApiDocument,
} from "./openapi-document";

async function main(): Promise<void> {
  const document = await buildOpenApiDocument();
  writeFileSync(OPENAPI_FILE_PATH, serializeOpenApiDocument(document), "utf8");
  console.log(`OpenAPI записан в ${OPENAPI_FILE_PATH}`);
}

main().then(
  () => process.exit(0),
  (error: unknown) => {
    console.error(error);
    process.exit(1);
  },
);
