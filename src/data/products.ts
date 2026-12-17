export const products = [
  {
    id: "dz-1001",
    code: "DZ-RTS-1001",
    slug: "redtape-short-socks",
    name: "Redtape Ankle Sports Socks",
    brand: "Redtape",
    category: "Short",
    price: 99, // TODO: owner to confirm real price
    shortDescription:
      "Short ribbed ankle socks with mesh ventilation and cushioned heel and toe.",
    description:
      "Redtape Ankle Sports Socks feature a ribbed cuff that stays in place, breathable mesh ventilation zones across the top of the foot, a cushioned heel and toe, and the Redtape wing logo on the cuff.",
    features: [
      "Ribbed cuff that stays up",
      "Mesh ventilation zones on the top of the foot",
      "Cushioned heel and toe for everyday comfort",
    ],
    fabric: "Cotton blend with elastane", // TODO: owner to confirm exact fabric
    care: "Machine wash cold. Tumble dry low.", // TODO: confirm from label
    colors: [
      {
        name: "White",
        hex: "#FFFFFF",
        inStock: true,
        images: [
          "/products/DZ-RTS-1001/defender-ankle-socks-white-hero.webp",
          "/products/DZ-RTS-1001/defender-ankle-socks-white-pack-of-3.webp",
          "/products/DZ-RTS-1001/defender-ankle-socks-white-back-view.webp",
          "/products/DZ-RTS-1001/defender-ankle-socks-white-fabric-closeup.webp",
        ],
      },
      {
        name: "Black",
        hex: "#17171A",
        inStock: true,
        images: [
          "/products/DZ-RTS-1001/defender-ankle-socks-black-hero.webp",
          "/products/DZ-RTS-1001/defender-ankle-socks-black-pack-of-3.webp",
          "/products/DZ-RTS-1001/defender-ankle-socks-black-back-view.webp",
          "/products/DZ-RTS-1001/defender-ankle-socks-black-fabric-closeup.webp",
        ],
      },
      {
        name: "Blue",
        hex: "#043565",
        inStock: true,
        images: [
          "/products/DZ-RTS-1001/defender-ankle-socks-navy-hero.webp",
          "/products/DZ-RTS-1001/defender-ankle-socks-navy-pack-of-3.webp",
          "/products/DZ-RTS-1001/defender-ankle-socks-navy-back-view.webp",
          "/products/DZ-RTS-1001/defender-ankle-socks-navy-fabric-closeup.webp",
        ],
      },
      {
        name: "Brown",
        hex: "#6B4423",
        inStock: true,
        images: [
          "/products/DZ-RTS-1001/defender-ankle-socks-chestnut-brown-hero.webp",
          "/products/DZ-RTS-1001/defender-ankle-socks-chestnut-brown-pack-of-3.webp",
          "/products/DZ-RTS-1001/defender-ankle-socks-chestnut-brown-back-view.webp",
          "/products/DZ-RTS-1001/defender-ankle-socks-chestnut-brown-fabric-closeup.webp",
        ],
      },
      {
        name: "Sage Green",
        hex: "#9CAE81",
        inStock: true,
        images: [
          "/products/DZ-RTS-1001/defender-ankle-socks-sage-green-hero.webp",
          "/products/DZ-RTS-1001/defender-ankle-socks-sage-green-pack-of-3.webp",
          "/products/DZ-RTS-1001/defender-ankle-socks-sage-green-back-view.webp",
          "/products/DZ-RTS-1001/defender-ankle-socks-sage-green-fabric-closeup.webp",
        ],
      },
    ],
    sizes: [{ label: "Short", inStock: true }],
  },
  {
    id: "dz-1002",
    code: "DZ-RTSL-1002",
    slug: "redtape-semi-long-socks",
    name: "Redtape Semi Long Socks",
    brand: "Redtape",
    category: "Semi Long",
    price: 119, // TODO: owner to confirm real price
    shortDescription:
      "Semi-long mid-calf socks with a taller ribbed cuff, mesh ventilation, and cushioned heel and toe.",
    description:
      "Redtape Semi Long Socks feature a taller semi-long ribbed cuff for mid-calf coverage, breathable mesh ventilation zones across the top of the foot, a cushioned heel and toe, and the Redtape wing logo on the cuff.",
    features: [
      "Taller ribbed cuff for semi-long mid-calf coverage",
      "Mesh ventilation zones on the top of the foot",
      "Cushioned heel and toe for everyday comfort",
    ],
    fabric: "Cotton blend with elastane", // TODO: owner to confirm exact fabric
    care: "Machine wash cold. Tumble dry low.", // TODO: confirm from label
    colors: [
      {
        name: "White",
        hex: "#FFFFFF",
        inStock: true,
        images: [1, 2, 3, 4].map((n) => `/products/DZ-RTSL-1002/white-${n}.webp`),
      },
      { name: "Black", hex: "#17171A", inStock: false, images: [] },
      { name: "Blue", hex: "#1D4ED8", inStock: false, images: [] },
      { name: "Brown", hex: "#6B4423", inStock: false, images: [] },
    ],
    sizes: [{ label: "Semi Long", inStock: true }],
  },
  {
    id: "dz-1003",
    code: "DZ-NKSL-1003",
    slug: "nike-everyday-cushioned-crew-socks",
    name: "Nike Everyday Cushioned Crew Socks",
    brand: "Nike",
    category: "Semi Long",
    price: 119, // TODO: owner to confirm real price
    // styleCode: "SX7666-010"
    shortDescription:
      "Cushioned crew socks with a thick terry sole and supportive arch band.",
    description:
      "Nike Everyday Cushioned socks built for workouts and daily wear. The thick terry sole adds comfort for drills and lifts, and a ribbed arch band wraps the midfoot for a supportive feel.",
    features: [
      "Thick terry sole for comfort and impact absorption",
      "Ribbed arch band for a supportive feel",
      "Crew silhouette covering the ankle and lower calf",
    ],
    fabric: "67% Cotton, 30% Polyester, 2% Spandex, 1% Nylon",
    care: "Machine wash.",
    colors: [
      { name: "White", hex: "#FFFFFF", inStock: false, images: [] },
      {
        name: "Black",
        hex: "#17171A",
        inStock: true,
        images: [
          "/products/DZ-NKSL-1003/defender-semi-long-socks-black-hero.webp",
          "/products/DZ-NKSL-1003/defender-semi-long-socks-black-side-view.webp",
          "/products/DZ-NKSL-1003/defender-semi-long-socks-black-pack-of-3.webp",
          "/products/DZ-NKSL-1003/defender-semi-long-socks-black-back-view.webp",
          "/products/DZ-NKSL-1003/defender-semi-long-socks-black-fabric-closeup.webp",
        ],
      },
      { name: "Blue", hex: "#1D4ED8", inStock: false, images: [] },
      { name: "Brown", hex: "#6B4423", inStock: false, images: [] },
    ],
    sizes: [{ label: "Semi Long", inStock: true }],
  },
]