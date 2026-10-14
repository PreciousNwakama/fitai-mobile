# HUB launch milestone 2: Story publication recovery

Implemented the approved story publication and upload recovery scope only. HUB simplification remains milestone 3.

## Root cause and repair

The installed Supabase Storage SDK retains a HEAD missing-object error alongside `data:false` for HTTP 400/404. Story publication previously threw on every such error, aborting a new camera/gallery story before uploading. A regression using the actual installed SDK with controlled HEAD responses reproduces this result shape.

Story object checks now interpret only that explicit false/missing result as absence; authentication, permission and server failures remain errors. Upload tracking is registered before inspection to satisfy the deployed pending-media policy and support lost-acknowledgment recovery. Story uploads now receive the cancellation signal and use the existing shared stall/deadline protection. Cancel is available during preparation and upload; publication remains a server-confirmed operation. Draft originals, captions, audiences and batch/frame IDs remain stable for retry. Safe diagnostics contain stage and bounded error code only. Existing localized story feedback is reused, including for upload timeout.

Deployed story/upload/batch and storage policies were inspected before edits. No schema or permission changes were needed.

## Passed checks

- TypeScript and both translation audits; existing app-wide English-match warnings unchanged, no new copy.
- Story regressions: real SDK missing-result shape, durable camera photo after source eviction, stage/progress reporting, denied storage, upload cancellation/retry, 59/60/61/180/300-second video batches, stable order, original retention and lost upload/publication acknowledgments. Native encoding and transport are mocked.
- Shared media upload recovery, story composer, story playback/hold-to-pause, full-duration video preparation and mixed-post publication regressions.
- Deployed rolled-back three-frame story fixture: atomic publish/replay, common expiry/audience, unpublished media privacy, authorized recipient reads and expiry.
- Deployed rolled-back single-photo fixture: null video duration, correct JPEG metadata, 24-hour expiry, replay without duplicate frames, recipient media access and cross-account publication rejection.

## Phone acceptance still pending

No USB phone was connected. A separately approved replacement APK must include this repair plus the previously committed upload stall protection; the delivered 1.0.6/build 9 does not contain these fixes.

The reported five-minute HUB video on mobile data is not device-verified. Record the file's actual byte size, preparation duration, byte progress, completion time and any safe failure code; then verify reload and authorized recipient playback. Three minutes of elapsed time alone is not proof of a stall. Real native encoding/audio, camera/gallery upload over mobile data, interruption/retry, actual recipient playback and restart remain pending. The committed timeout is recovery protection, not proof of the underlying network transfer cause.
