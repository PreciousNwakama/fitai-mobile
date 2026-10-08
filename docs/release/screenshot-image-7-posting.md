# Image 7: carousel limit and posting progress

The active HUB composer supports up to ten photos/videos in one post. The displayed count is selected attachments / maximum attachments; it does not mean a user must select ten. Both picker actions and the shared post service use the same limit, and oversized service calls fail before uploading rather than silently dropping files.

Uploads now use at most three concurrent workers instead of uploading every attachment serially. Carousel order remains the user's selection order. The composer shows completed files / total while uploading and a separate saving stage during publication. Mixed-media types and upload progress are passed through the composer and HUB data hook. A failed batch stops scheduling additional files, waits for active uploads to settle, and cleans up successful objects before surfacing the failure. The draft remains available for retry.

Checks: `npm run check`, `npm run test:post-media`, `npm run test:community-upload` (nine scenarios), and integration smoke tests. The general translation audit retains its existing warnings.

Limits: concurrency removes serial waiting but cannot guarantee upload speed on a slow network. Android picker behavior and real upload timing require phone acceptance after a replacement APK. No build or OTA is created by this milestone. Image 8's missing media/author display and Image 9's reel behavior remain separate milestones.

Phone acceptance: select ten photos; select a mix of photos and videos up to ten; remove one and add another; publish while watching progress; interrupt connectivity during upload and retry the retained draft. Verify selection order and that eleven items cannot be submitted.
