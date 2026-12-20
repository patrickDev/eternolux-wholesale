// open-next.config.ts — created for @opennextjs/cloudflare
import { defineCloudflareConfig } from "@opennextjs/cloudflare";

export default defineCloudflareConfig({
	// R2 caching is optional — add r2IncrementalCache here once you set up an R2 bucket
	// See https://opennext.js.org/cloudflare/caching
});
