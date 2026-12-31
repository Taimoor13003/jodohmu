import { ImageResponse } from "next/og";
import { readFile } from "fs/promises";
import path from "path";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import cloudinary from "@/lib/cloudinary";
import { adminDb } from "@/lib/firebase-admin";
import { SOCIAL_POSTS } from "@/lib/social";
import type { Figure } from "@/lib/social-figures";
import {
  PostError, REEL_SIZE, autoStory, claimAndPublish, errorText, finishAutoStory, finishPost, googleFont, hostCard, hostLayer,
  instagramAccount, metaToken, publishReel, shareToFacebook, warmVideo,
} from "@/lib/social-server";

/* A finished rishta on @asanikah.pk (Dec 31 2026). The person is marked done on their own post (doneAt), which stops
   the team and the scripts suggesting them, and a "Rishta ho gaya" poster can go up in its place as a new Reel.
   The poster says the profile has been removed, so it needs the old Instagram reel archived first. Meta gives apps no
   way to archive, so a person does that in the Instagram app and ticks it here.
   The poster has its own record (asanikah_done/<code>): the same fields as a social_posts one, so the normal
   publishing steps work on it, but it never shows up as a second profile. */

export const ASANIKAH_DONE = "asanikah_done";
type Actor = { uid: string; name: string };
export type DoneChecks = { igHidden: boolean; fbHidden: boolean; familyOk: boolean };

const SECONDS = 8;
// Same limits as createPost: a post stuck this long can be tried again
const STALE_MS = 20 * 60 * 1000;

// The artwork, drawn once (output/pakistan-rishta/rishta-done/source): the page with its empty arch, and what goes in it
const ART = {
  frame: path.join(process.cwd(), "public", "social-figures", "asanikah-done", "frame.png"),
  man: path.join(process.cwd(), "public", "social-figures", "asanikah-done", "man.png"),
  man_peci: path.join(process.cwd(), "public", "social-figures", "asanikah-done", "man-peci.png"),
  man_peci_beard: path.join(process.cwd(), "public", "social-figures", "asanikah-done", "man-peci-beard.png"),
  woman: path.join(process.cwd(), "public", "social-figures", "asanikah-done", "woman.png"),
  hijab: path.join(process.cwd(), "public", "social-figures", "asanikah-done", "hijab.png"),
} satisfies Record<Figure | "frame", string>;
const artData = async (key: keyof typeof ART) => `data:image/png;base64,${(await readFile(ART[key])).toString("base64")}`;

// The whole poster, or only what sits inside the arch on a transparent page (it fades in over the frame in the Reel)
export async function renderDonePoster(code: string, figure: Figure, inside = false): Promise<ArrayBuffer> {
  const [frame, art, font] = await Promise.all([inside ? null : artData("frame"), artData(figure), googleFont("Inter", "wght@600", code)]);
  if (!font) throw new Error("The poster's font could not be loaded. Try again in a minute.");
  const full = { position: "absolute" as const, left: 0, top: 0, width: REEL_SIZE.width, height: REEL_SIZE.height };
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", fontFamily: "Inter" }}>
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
        {frame && <img src={frame} style={full} />}
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
        <img src={art} style={full} />
        <div style={{ position: "absolute", left: 0, top: 1300, width: REEL_SIZE.width, display: "flex", justifyContent: "center" }}>
          <div style={{ display: "flex", padding: "14px 38px", borderRadius: 50, border: "2px solid #C9A24A", fontSize: 36, fontWeight: 600, letterSpacing: 5, color: "#F0D48A" }}>{code}</div>
        </div>
      </div>
    ),
    { ...REEL_SIZE, fonts: [{ name: "Inter", data: font, weight: 600, style: "normal" }] },
  ).arrayBuffer();
}

// Says only what we know: the rishta is done, not that it was made through us
export const doneCaption = (code: string) => `Alhamdulillah, rishta ho gaya! 🤲

Profile ${code} ka rishta ho gaya hai. Allah Ta'ala is rishte mein barkat ataa farmaye, Ameen.

This profile has been removed and is no longer available.

Apne liye ya apni family ke liye rishta dhoond rahe hain? Admin ko DM karein.

#rishta #rishtapakistan #nikah #alhamdulillah #zarooraterishta`;

// The poster over the page's own Reel background, for its music. Layer names are new on every build (see buildReel)
export async function buildDoneReel(code: string, figure: Figure): Promise<{ videoUrl: string; coverUrl: string }> {
  const build = `${code}-done-${Date.now().toString(36)}`;
  const [poster, inside] = await Promise.all([renderDonePoster(code, figure), renderDonePoster(code, figure, true)]);
  const frame = await readFile(ART.frame);
  const [coverUrl, frameId, insideId] = await Promise.all([
    hostCard(poster, build), hostLayer(new Uint8Array(frame).buffer, `${build}-frame`), hostLayer(inside, `${build}-inside`),
  ]);
  const layer = (id: string, start: number, fade: number) => `l_${id.replace(/\//g, ":")}/${fade ? `e_fade:${fade}/` : ""}fl_layer_apply,so_${start},eo_${SECONDS}`;
  const videoUrl = cloudinary.url("social-reels/base/asanikah-v2", {
    resource_type: "video", format: "mp4",
    raw_transformation: `so_0,du_${SECONDS}/${layer(frameId, 0, 0)}/${layer(insideId, 0.2, 700)}/q_auto,vc_h264,ac_aac`,
  });
  await warmVideo(videoUrl);
  return { videoUrl, coverUrl };
}

// The published profile behind a code
async function profilePost(code: string) {
  if (!/^AN-[A-Z0-9]{4}$/.test(code)) throw new PostError("That is not an Asanikah code.", 400);
  const snap = await adminDb().collection(SOCIAL_POSTS).where("code", "==", code).limit(1).get();
  const doc = snap.docs[0];
  if (!doc || doc.data().page !== "asanikah") throw new PostError(`No posted profile with the code ${code}.`, 404);
  return { ref: doc.ref, post: doc.data() };
}
const figureOf = (post: FirebaseFirestore.DocumentData): Figure => {
  const f = (post.card as { figure?: string } | undefined)?.figure;
  return f && f in ART && f !== "frame" ? (f as Figure) : /▫️ Gender: Male/i.test(String(post.caption)) ? "man" : "woman";
};

export async function donePreview(code: string) {
  const { post } = await profilePost(code);
  const saved = (await adminDb().collection(ASANIKAH_DONE).doc(code).get()).data();
  const png = await renderDonePoster(code, figureOf(post));
  return { image: `data:image/png;base64,${Buffer.from(png).toString("base64")}`, caption: (saved?.caption as string) || doneCaption(code), poster: saved ? posterState(saved) : null };
}

const posterState = (x: FirebaseFirestore.DocumentData) => ({
  status: x.status as string, error: (x.error as string) ?? null, permalink: (x.permalink as string) ?? null,
  fbStatus: (x.fbStatus as string) ?? null, fbPermalink: (x.fbPermalink as string) ?? null, fbError: (x.fbError as string) ?? null,
  storyStatus: (x.storyStatus as string) ?? null, storyError: (x.storyError as string) ?? null,
});

// The person is taken: nobody is offered them any more. Also saves the ticks, so one person can prepare and another approve
export async function markDone(code: string, checks: DoneChecks, actor: Actor) {
  const { ref, post } = await profilePost(code);
  const first = !post.doneAt;
  await ref.update({
    doneAt: post.doneAt ?? FieldValue.serverTimestamp(), doneBy: post.doneBy ?? actor.name,
    doneIgHidden: checks.igHidden, doneFbHidden: checks.fbHidden, doneFamilyOk: checks.familyOk, updatedAt: FieldValue.serverTimestamp(),
  });
  if (first) await leadNote(post, `Rishta done: ${code} is marked as no longer available.`, actor);
}

// The rishta broke off, or it was the wrong code. A poster already online stays up: only a person can take it down
export async function undoDone(code: string, actor: Actor) {
  const { ref, post } = await profilePost(code);
  if (!post.doneAt) return;
  const gone = FieldValue.delete();
  await ref.update({ doneAt: gone, doneBy: gone, doneIgHidden: gone, doneFbHidden: gone, doneFamilyOk: gone, updatedAt: FieldValue.serverTimestamp() });
  await leadNote(post, `${code} is available again (rishta done was undone).`, actor);
}

// Kept on the lead's Call Desk history, like every other step
async function leadNote(post: FirebaseFirestore.DocumentData, note: string, actor: Actor) {
  const id = String(post.candidateId ?? "").replace(/^lead:/, "");
  if (!String(post.candidateId ?? "").startsWith("lead:")) return;
  const lead = adminDb().collection("calldesk_contacts").doc(id);
  if (!(await lead.get()).exists) return;
  await lead.update({ lastAction: "note", lastActivityAt: FieldValue.serverTimestamp(), lastActivityBy: actor.name });
  await adminDb().collection("calldesk_activity").add({
    byUid: actor.uid, byName: actor.name, day: new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }), contactId: id,
    contactName: post.candidateName ?? "", type: "note", note, statusFrom: null, statusTo: null, followUpDate: null, followUpTime: null,
    followUpNote: null, assignedTo: null, assignedName: null, createdAt: FieldValue.serverTimestamp(),
  });
}

/* Publishes the poster: Instagram Reel, Facebook (only if the old Facebook post is gone too) and the story.
   What Instagram is still processing when the request runs out of time is finished by finishDone. */
export async function postDone(code: string, caption: string, actor: Actor) {
  const started = Date.now();
  if (!metaToken()) throw new PostError("Instagram is not connected yet.", 400);
  const text = caption.trim().slice(0, 2200);
  if (!text) throw new PostError("Write a caption first.", 400);
  const { ref: postRef, post } = await profilePost(code);
  if (!post.doneAt) throw new PostError("Mark the rishta as done first.", 400);
  if (!post.doneFamilyOk) throw new PostError("The family has to agree to the poster first.", 400);
  if (!post.doneIgHidden) throw new PostError("Archive or delete the old Instagram reel first: the poster says the profile has been removed.", 400);
  const toFacebook = Boolean(post.doneFbHidden) || !post.fbPermalink;

  const ref = adminDb().collection(ASANIKAH_DONE).doc(code);
  // Claimed first, so a double click never posts twice
  await adminDb().runTransaction(async (tx) => {
    const now = (await tx.get(ref)).data();
    if (now?.status === "published") throw new PostError("This poster is already online.", 409);
    if (now?.status === "publishing" && Date.now() - ((now.updatedAt as Timestamp | undefined)?.toMillis() ?? 0) < STALE_MS) throw new PostError("This poster is already being published.", 409);
    tx.set(ref, {
      code, candidateId: post.candidateId, candidateName: post.candidateName ?? "", page: "asanikah", handle: post.handle, figure: figureOf(post),
      caption: text, format: "reel", status: "publishing", error: null, permalink: null, mediaId: null, containerId: null, igUserId: null, publishClaimed: false,
      imageUrls: [], videoUrl: null,
      fbStatus: now?.fbPostId ? now.fbStatus : null, fbPostId: now?.fbPostId ?? null, fbPermalink: now?.fbPermalink ?? null, fbError: null,
      storyStatus: now?.storyStatus === "published" ? "published" : null, storyId: now?.storyStatus === "published" ? now.storyId ?? null : null, storyError: null,
      byUid: actor.uid, byName: actor.name, createdAt: now?.createdAt ?? FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(),
    });
  });

  let live = false;
  let facebook: Promise<void> | null = null;
  try {
    const account = await instagramAccount(post.handle as string);
    if (!account) throw new Error(`The poster can't see @${post.handle}. Check its access in Meta Business Settings.`);
    const { videoUrl, coverUrl } = await buildDoneReel(code, figureOf(post));
    await ref.update({ videoUrl, imageUrls: [coverUrl], updatedAt: FieldValue.serverTimestamp() });
    if (toFacebook) facebook = shareToFacebook(ref, post.handle as string, { video: videoUrl }, text);
    const result = await publishReel(account.id, videoUrl, coverUrl, text, started + 45_000,
      (containerId) => ref.update({ containerId, igUserId: account.id, updatedAt: FieldValue.serverTimestamp() }).then(() => undefined),
      async () => { const done = await claimAndPublish(ref); if (done) live = true; return done; });
    await facebook;
    if (!result.pending) await autoStory(ref, started + 55_000);
  } catch (err) {
    await facebook;
    if (!live) {
      const message = errorText(err) || "Posting failed.";
      await ref.update({ status: "failed", error: message, updatedAt: FieldValue.serverTimestamp() });
      await linkPoster(postRef, ref);
      throw new PostError(message, 502);
    }
  }
  return linkPoster(postRef, ref);
}

// Called while the screen waits: publishes the Reel, then the story, once Instagram has processed them
export async function finishDone(code: string) {
  const ref = adminDb().collection(ASANIKAH_DONE).doc(code);
  const now = (await ref.get()).data();
  if (!now) throw new PostError("There is no poster for this code yet.", 404);
  if (now.status === "publishing") await finishPost(ref);
  else if (["waiting", "publishing"].includes(now.storyStatus)) await finishAutoStory(ref);
  return linkPoster((await profilePost(code)).ref, ref);
}

// The poster's state on the profile's own record, so the desk shows it without another read per profile
async function linkPoster(postRef: FirebaseFirestore.DocumentReference, ref: FirebaseFirestore.DocumentReference) {
  const state = posterState((await ref.get()).data()!);
  await postRef.update({ donePosterStatus: state.status, donePosterLink: state.permalink, updatedAt: FieldValue.serverTimestamp() });
  return state;
}
