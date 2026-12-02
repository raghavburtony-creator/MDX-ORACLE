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
  tomato_aphid: {
    url: commons("CSIRO ScienceImage 7331 Aphids on cotton 7.jpg"),
    page: "https://commons.wikimedia.org/wiki/File:CSIRO_ScienceImage_7331_Aphids_on_cotton_7.jpg",
    credit: "Dr Lewis Wilson, CSIRO",
    license: "CC BY 3.0",
  },
  tomato_thrips: {
    url: commons("Frankliniella occidentalis 5364132-LGPT.jpg"),
    page: "https://commons.wikimedia.org/wiki/File:Frankliniella_occidentalis_5364132-LGPT.jpg",
    credit: "Frank Peairs, Colorado State University, Bugwood.org",
    license: "CC BY 3.0",
  },
  tomato_spider_mites: {
    url: commons("Solanum lycopersicum - spider mite -Clemson University - USDA.jpg"),
    page: "https://commons.wikimedia.org/wiki/File:Solanum_lycopersicum_-_spider_mite_-Clemson_University_-_USDA.jpg",
    credit: "Clemson University - USDA Cooperative Extension Slide Series, Bugwood.org",
    license: "CC BY 3.0 US",
  },
  tomato_cutworm: {
    url: commons("Agrotis ipsilon larva.jpg"),
    page: "https://commons.wikimedia.org/wiki/File:Agrotis_ipsilon_larva.jpg",
    credit: "W.M. Hantsbarger, Bugwood.org",
    license: "CC BY 3.0 US",
  },
  tomato_mealybug: {
    url: commons("Phenacoccus solenopsis - Solenopsis mealybug - Unlu bit 02.JPG"),
    page: "https://commons.wikimedia.org/wiki/File:Phenacoccus_solenopsis_-_Solenopsis_mealybug_-_Unlu_bit_02.JPG",
    credit: "Zeynel Cebeci",
    license: "CC BY-SA 3.0",
  },
  tomato_leaf_miner: {
    url: commons("Agromyzidae tomato Leaf miners Минирующие мухи DSCN3625.jpg"),
    page: "https://commons.wikimedia.org/wiki/File:Agromyzidae_tomato_Leaf_miners_%D0%9C%D0%B8%D0%BD%D0%B8%D1%80%D1%83%D1%8E%D1%89%D0%B8%D0%B5_%D0%BC%D1%83%D1%85%D0%B8_DSCN3625.jpg",
    credit: "Flowersabc",
    license: "CC BY-SA 2.0",
  },
  tomato_fruit_caterpillar: {
    url: commons("CSIRO ScienceImage 7410 A larva of Helicoverpa armigera the worlds worst insect pest.jpg"),
    page: "https://commons.wikimedia.org/wiki/File:CSIRO_ScienceImage_7410_A_larva_of_Helicoverpa_armigera_the_worlds_worst_insect_pest.jpg",
    credit: "David McClenaghan, CSIRO",
    license: "CC BY 3.0",
  },
  tomato_target_spot: {
    url: commons("Corynespora cassiicola Ring-Spot Symptoms in Tomato Leaves.png"),
    page: "https://commons.wikimedia.org/wiki/File:Corynespora_cassiicola_Ring-Spot_Symptoms_in_Tomato_Leaves.png",
    credit: "Dr. Ken Pernezny, Gary Vallad, Abraham Fulmer",
    license: "CC BY-SA 4.0",
  },
};
