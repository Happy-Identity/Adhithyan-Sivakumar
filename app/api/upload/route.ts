import { handleUpload, type HandleUploadBody } from "@vercel/blob/client"
import { NextResponse } from "next/server"

/**
 * Issues short-lived tokens so the browser can upload voice/video recordings
 * straight to Vercel Blob (bypassing the ~4.5 MB function body limit).
 * Needs BLOB_READ_WRITE_TOKEN — added automatically when you connect a Blob store in Vercel.
 */
export async function POST(request: Request) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json({ error: "Recording uploads are not configured." }, { status: 501 })
  }
  const body = (await request.json()) as HandleUploadBody
  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        if (!pathname.startsWith("recordings/")) throw new Error("Invalid upload path")
        return {
          allowedContentTypes: ["audio/webm", "audio/mp4", "audio/ogg", "audio/mpeg", "video/webm", "video/mp4"],
          maximumSizeInBytes: 60 * 1024 * 1024,
          addRandomSuffix: true,
        }
      },
      onUploadCompleted: async () => {},
    })
    return NextResponse.json(result)
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 })
  }
}
