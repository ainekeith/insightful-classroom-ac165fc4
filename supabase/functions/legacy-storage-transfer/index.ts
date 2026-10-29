// The one-time, checksum-restricted migration uploader has been retired.
// Keep this tombstone until the function is removed through project administration.
Deno.serve(() => new Response('Legacy storage import is closed', { status: 410 }));
