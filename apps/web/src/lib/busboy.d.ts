// Server-side multipart parser shipped with Next. Only the API used by the wizard.
declare module "next/dist/compiled/busboy" {
  import type { Writable } from "node:stream";
  export default function busboy(options: {
    headers: { "content-type": string };
    limits: { files: number; fields: number; parts: number; fileSize: number; fieldSize: number };
  }): Writable;
}
