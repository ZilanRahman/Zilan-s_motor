export const VEHICLE_CATALOG = [
  // Bikes
  {
    id: 'bike_viper',
    category: 'bike',
    name: 'Street Viper',
    price: 0,
    desc: 'ব্যালেন্সড স্ট্রিট সুপারবাইক',
    speedBonus: 0,
    steerSpeed: 12.2,
    nitroRegen: 4.5,
    armor: 0,
    scoreMult: 1.0,
    beastExtra: 0,
    stats: { speed: 3, handling: 4, armor: 1 }
  },
  {
    id: 'bike_ninja',
    category: 'bike',
    name: 'Ninja Apex',
    price: 25,
    desc: 'হাই-স্পিড ও শার্প টার্নিং বাইক',
    speedBonus: 6,
    steerSpeed: 13.8,
    nitroRegen: 6.2,
    armor: 0,
    scoreMult: 1.1,
    beastExtra: 1.0,
    stats: { speed: 4, handling: 5, armor: 1 }
  },
  {
    id: 'bike_ducati',
    category: 'bike',
    name: 'Ducati Inferno',
    price: 60,
    desc: 'গোল্ড রিম + ১টি ফ্রি শিল্ড আর্মার',
    speedBonus: 12,
    steerSpeed: 14.8,
    nitroRegen: 7.5,
    armor: 1,
    scoreMult: 1.2,
    beastExtra: 2.0,
    stats: { speed: 5, handling: 5, armor: 3 }
  },

  // Cars
  {
    id: 'car_coupe',
    category: 'car',
    name: 'Drift Coupe',
    price: 40,
    desc: 'স্পোর্টস কুপ কার + ১টি ফ্রি আর্মার',
    speedBonus: 5,
    steerSpeed: 11.4,
    nitroRegen: 5.8,
    armor: 1,
    scoreMult: 1.15,
    beastExtra: 1.0,
    stats: { speed: 4, handling: 3, armor: 3 }
  },
  {
    id: 'car_police',
    category: 'car',
    name: 'Police Cruiser',
    price: 85,
    desc: 'ফ্ল্যাশিং সাইরেন লাইট + ২৫% বেশি স্কোর',
    speedBonus: 9,
    steerSpeed: 12.2,
    nitroRegen: 6.8,
    armor: 1,
    scoreMult: 1.25,
    beastExtra: 1.5,
    stats: { speed: 4, handling: 4, armor: 4 }
  },
  {
    id: 'car_hyper',
    category: 'car',
    name: 'Cyber Hyper-GT',
    price: 140,
    desc: 'আল্টিমেট হাইপারকার + ২টি শিল্ড আর্মার',
    speedBonus: 15,
    steerSpeed: 13.2,
    nitroRegen: 8.5,
    armor: 2,
    scoreMult: 1.35,
    beastExtra: 2.5,
    stats: { speed: 5, handling: 4, armor: 5 }
  },

  // Trucks
  {
    id: 'truck_pickup',
    category: 'truck',
    name: 'Monster Pickup 4x4',
    price: 35,
    desc: 'অফ-রোড পিকআপ ট্রাক + ২টি শিল্ড আর্মার',
    speedBonus: 4,
    steerSpeed: 10.8,
    nitroRegen: 5.5,
    armor: 2,
    scoreMult: 1.15,
    beastExtra: 1.5,
    stats: { speed: 3, handling: 3, armor: 4 }
  },
  {
    id: 'truck_hauler',
    category: 'truck',
    name: 'Highway Hauler',
    price: 75,
    desc: 'বিগ সেমি-ট্রাক + ৩টি শিল্ড আর্মার',
    speedBonus: 7,
    steerSpeed: 9.8,
    nitroRegen: 6.2,
    armor: 3,
    scoreMult: 1.25,
    beastExtra: 2.0,
    stats: { speed: 4, handling: 2, armor: 5 }
  },
  {
    id: 'truck_titan',
    category: 'truck',
    name: 'Titan Armored Rig',
    price: 150,
    desc: 'হেভি আর্মার্ড ট্রাক + ৪টি শিল্ড আর্মার',
    speedBonus: 11,
    steerSpeed: 10.5,
    nitroRegen: 7.2,
    armor: 4,
    scoreMult: 1.4,
    beastExtra: 3.0,
    stats: { speed: 4, handling: 3, armor: 5 }
  }
];

export function getVehicleById(id) {
  return VEHICLE_CATALOG.find((v) => v.id === id) || VEHICLE_CATALOG[0];
}
