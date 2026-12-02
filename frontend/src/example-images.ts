export interface ExampleImage {
  url: string;
  page: string;
  credit: string;
  license: string;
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
  tomato_late_blight: {
    url: commons("Late blight on tomato leaf (7871756748).jpg"),
    page: "https://commons.wikimedia.org/wiki/File:Late_blight_on_tomato_leaf_(7871756748).jpg",
    credit: "Dwight Sipler",
    license: "CC BY 2.0",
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
