export interface Product {
  id: string;
  name: string;
  description: string;
  price: number; // USD
  image: string;
  category: string;
}

export const products: Product[] = [
  {
    id: "prod_1",
    name: "Cardano Developer T-Shirt",
    description: "Premium cotton t-shirt with the Cardano logo. Perfect for blockchain enthusiasts and developers.",
    price: 29.99,
    image: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=400&h=400&fit=crop",
    category: "Apparel",
  },
  {
    id: "prod_2",
    name: "Crypto Hardware Wallet",
    description: "Secure your ADA and other cryptocurrencies with this hardware wallet. Bank-grade security.",
    price: 79.99,
    image: "https://images.unsplash.com/photo-1620321023374-d1a68fbc720d?w=400&h=400&fit=crop",
    category: "Electronics",
  },
  {
    id: "prod_3",
    name: "Blockchain Course Bundle",
    description: "Complete course on Cardano development. Learn Plutus, Marlowe, and smart contracts.",
    price: 149.99,
    image: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=400&h=400&fit=crop",
    category: "Education",
  },
  {
    id: "prod_4",
    name: "ADA Coffee Mug",
    description: "Start your day right with this premium ceramic mug featuring the Cardano logo.",
    price: 14.99,
    image: "https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?w=400&h=400&fit=crop",
    category: "Accessories",
  },
];

// Convert USD to ADA
export function usdToAda(usd: number, rate: number = 0.35): number {
  return Math.round((usd / rate) * 100) / 100;
}
