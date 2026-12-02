export interface ExampleImage {
  url: string;
  page: string;
  credit: string;
  license: string;
  /** false hides the credit line under the photo; the source stays in NOTICE.md. Default: shown. */
  showCredit?: boolean;
}

const commons = (fileName: string) =>
  `https://commons.wikimedia.org/wiki/Special:Redirect/file/${encodeURIComponent(fileName)}?width=640`;

// Remote images keep copyrighted photo files out of the repository. Each source page records its licence.
export const EXAMPLE_IMAGES: Readonly<Record<string, ExampleImage>> = {
  tomato_early_blight: {
    url: commons("Early blight on tomato leaves (7871930010).jpg"),
    page: "https://commons.wikimedia.org/wiki/File:Early_blight_on_tomato_leaves_(7871930010).jpg",
    credit: "Dwight Sipler",
    license: "CC BY 2.0",
  },
  // ASSUMPTION: the team chose this clearer late blight photo for the demo; its photographer and licence
  // are not recorded. The credit line is hidden (showCredit: false). Replace it with a photo whose own
  // licence is stated before any wider release, then remove the flag. Source note is in NOTICE.md.
  tomato_late_blight: {
    url: "/examples/tomato_late_blight.jpg",
    page: "https://commons.wikimedia.org/wiki/File:Late_blight_on_tomato_leaf_(7871756748).jpg",
    credit: "Photographer unknown",
    license: "Not recorded",
    showCredit: false,
  },
  tomato_mosaic_virus: {
    url: commons("Leaf with ToMV.jpg"),
    page: "https://commons.wikimedia.org/wiki/File:Leaf_with_ToMV.jpg",
    credit: "RosieScienceGal",
    license: "CC BY-SA 4.0",
  },
  tomato_septoria_leaf_spot: {
    url: commons("Tomato septoria leaf spot 3025.jpg"),
    page: "https://commons.wikimedia.org/wiki/File:Tomato_septoria_leaf_spot_3025.jpg",
    credit: "Wolan268",
    license: "CC0",
  },
  tomato_leaf_mold: {
    url: commons("Tomato Leaf Mold.jpg"),
    page: "https://commons.wikimedia.org/wiki/File:Tomato_Leaf_Mold.jpg",
    credit: "Elizabeth Bush, Virginia Tech, Bugwood.org",
    license: "CC BY 3.0",
  },
  // ASSUMPTION: these two come from the PlantDoc test photos, which are internet photos.
  // The dataset is CC BY 4.0, but that does not prove we may republish each image, and the original
  // photographer is not recorded. The credit line is hidden for now (showCredit: false); the source is in
// NOTICE.md. Replace them with photos whose own licence is stated, then remove the flag.
  tomato_bacterial_spot: {
    url: "/examples/tomato_bacterial_spot.jpg",
    page: "https://github.com/pratikkayal/PlantDoc-Dataset",
    credit: "PlantDoc dataset (Singh et al. 2020), photographer unknown",
    license: "CC BY 4.0 (dataset)",
    showCredit: false,
  },
  tomato_yellow_leaf_curl_virus: {
    url: "/examples/tomato_yellow_leaf_curl_virus.jpg",
    page: "https://github.com/pratikkayal/PlantDoc-Dataset",
    credit: "PlantDoc dataset (Singh et al. 2020), photographer unknown",
    license: "CC BY 4.0 (dataset)",
    showCredit: false,
  },
  tomato_healthy: {
    url: commons("Healthy tomato leaves (7871755330).jpg"),
    page: "https://commons.wikimedia.org/wiki/File:Healthy_tomato_leaves_(7871755330).jpg",
    credit: "Dwight Sipler",
    license: "CC BY 2.0",
  },
  tomato_whitefly: {
    url: commons("Whitefly.jpg"),
    page: "https://commons.wikimedia.org/wiki/File:Whitefly.jpg",
    credit: "Sabamohammad",
    license: "CC BY 4.0",
  },
};
