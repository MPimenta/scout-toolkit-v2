# Backup: earlier activity illustrations

Not served by the app and not shipped in the Docker image (`.dockerignore`). Kept so nothing is lost.

From 2026-12-20 the catalogue shows AEP brand placeholders instead of borrowed or generated art (decision 19 in `docs/context/decisions.md`). This folder holds what was used before:

- `*.png` / `*.svg`: the illustrations that were served from `public/activity-illustrations/`, named by the activity's slug.
- `previous-image-urls.csv`: the `image_url` each catalogue activity had on Preview before the change (`/activity-illustrations/…` for these files, `/media/activity-images/…` for images uploaded to Azure Blob, which stay in the container untouched).

To give an activity its own image again, upload it in the admin activity editor or with the bulk image upload; do not move these files back into `public/` without the maintainer.
