// One flat directory under Paths.document, one file per patient named by its uuid, as the
// legacy saves it (IMAGE_PATH/<uuid>.jpg, CameraActivity.java:183-187).
//
// Paths.document is app-private and survives eviction, unlike Paths.cache — a
// photo the system deleted would leave patient_photo pointing at nothing.
export const PHOTO_DIRECTORY = 'patient-photos';
/** Under PHOTO_DIRECTORY. A capture lives here until the save moves it into place. */
export const PHOTO_TEMP_DIRECTORY = 'temp';
export const PHOTO_EXTENSION = 'jpg';

// expo-image-picker takes 0..1. The legacy saves JPEG 95 scaled to fit 612x816 and uploads
// JPEG 70 (CameraActivity.java:286, Base64Utils.java:34); shrinking is parked.
export const PHOTO_QUALITY = 1;
