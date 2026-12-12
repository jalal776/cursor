import preview from "../../../../.storybook/preview";

import { ImageUploader } from "./image-uploader";

const meta = preview.meta({
  title: "Organisms/ImageUploader",
  component: ImageUploader,
  parameters: { layout: "padded" },
  args: {
    imageUrl: null,
    name: "سارا",
    disabled: false,
    onUploaded: () => undefined,
    onCleared: () => undefined,
  },
});

export const Empty = meta.story({});

export const WithImage = meta.story({
  args: {
    imageUrl: "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
    name: "سارا",
  },
});
