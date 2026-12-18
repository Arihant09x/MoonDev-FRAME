import { z } from "zod";
import { platformIds } from "./platforms.js";

export const brandKitSchema = z.object({ creatorName: z.string().max(120).optional(), artistName: z.string().max(120).optional(), logoReference: z.string().max(2000).optional(), primaryColour: z.string().max(40).optional(), secondaryColour: z.string().max(40).optional(), accentColour: z.string().max(40).optional(), typographyPreference: z.string().max(120).optional(), visualIdentity: z.string().max(1000).optional() }).default({});
export const briefSchema = z.object({ projectName: z.string().min(1).max(160), releaseType: z.enum(["music", "film_video"]), description: z.string().min(10).max(5000), genre: z.string().max(120).default(""), mood: z.string().max(300).default(""), language: z.string().min(1).max(80).default("English"), audience: z.string().max(500).default(""), tone: z.string().max(200).default("natural and specific"), creatorName: z.string().max(120).default(""), selectedPlatforms: z.array(z.enum(platformIds)).min(1).max(7), brandKit: brandKitSchema.optional() });
export const imageReferenceSchema = z.object({ mimeType: z.enum(["image/png", "image/jpeg", "image/webp"]), data: z.string().min(1).max(4_000_000).regex(/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/, "Expected base64 image bytes") }).optional();
export const copyRequestSchema = briefSchema;
export const artworkRequestSchema = z.object({ brief: briefSchema, platform: z.enum(platformIds), aspectRatio: z.enum(["16:9", "9:16", "4:5", "1:1"]).optional(), outputFormat: z.enum(["png", "jpeg"]).default("jpeg"), artworkStyle: z.string().max(500).default("cinematic, polished promotional artwork"), visualDescription: z.string().max(1500).default(""), referenceImage: imageReferenceSchema });
export const regenerateSectionSchema = z.object({ existingContent: z.record(z.string(), z.unknown()), sectionName: z.string().min(1).max(100), brief: briefSchema, newInstructions: z.string().max(1000).default("") });
export const regenerateArtworkSchema = z.object({ existingVisualPrompt: z.string().min(1).max(3000), platform: z.enum(platformIds), newCreativeDirection: z.string().min(1).max(1000), visualStyle: z.string().max(250).optional(), mood: z.string().max(250).optional(), composition: z.string().max(400).optional(), lighting: z.string().max(250).optional(), background: z.string().max(250).optional(), colourPalette: z.string().max(250).optional(), outputFormat: z.enum(["png", "jpeg"]).default("jpeg"), referenceImage: imageReferenceSchema, brief: briefSchema.optional() });
export const releaseKitSchema = z.object({ brief: briefSchema, includeCopy: z.boolean().default(true), artworkPlatforms: z.array(z.enum(platformIds)).max(7).default([]).refine((items) => new Set(items).size === items.length, "Artwork platforms must be unique"), artworkStyle: z.string().max(500).default("cinematic, polished promotional artwork"), visualDescription: z.string().max(1500).default("") }).superRefine((input, ctx) => {
  input.artworkPlatforms.forEach((platform, index) => { if (!input.brief.selectedPlatforms.includes(platform)) ctx.addIssue({ code: "custom", path: ["artworkPlatforms", index], message: "Artwork platform must be selected in the brief" }); });
});

export const copyOutputSchema = z.object({ platforms: z.partialRecord(z.enum(platformIds), z.record(z.string(), z.union([z.string(), z.array(z.string())]))) });
const nonempty = z.string().min(1);
export const platformCopySchemas = {
  youtube: z.object({ titles: z.array(nonempty).length(5), description: nonempty, tags: z.array(nonempty), hashtags: z.array(nonempty), pinnedComment: nonempty }).strict(),
  youtube_shorts: z.object({ title: nonempty, description: nonempty, hook: nonempty, hashtags: z.array(nonempty) }).strict(),
  instagram_feed: z.object({ caption: nonempty, hashtags: z.array(nonempty), callToAction: nonempty }).strict(),
  instagram_stories: z.object({ caption: nonempty, hashtags: z.array(nonempty), callToAction: nonempty }).strict(),
  tiktok: z.object({ hooks: z.array(nonempty).length(3), caption: nonempty, hashtags: z.array(nonempty) }).strict(),
  spotify: z.object({ releaseDescription: nonempty, trackPromotionalCopy: nonempty, artistPromotionalBio: nonempty }).strict(),
  soundcloud: z.object({ trackDescription: nonempty, tags: z.array(nonempty), releaseAnnouncement: nonempty }).strict()
} as const;
export type Brief = z.infer<typeof briefSchema>;
export type CopyOutput = z.infer<typeof copyOutputSchema>;
