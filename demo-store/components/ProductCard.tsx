"use client";

import { Product } from "@/lib/products";
import { useCart } from "@/lib/cart-context";
import { toast } from "sonner";

interface ProductCardProps {
  product: Product;
}

export default function ProductCard({ product }: ProductCardProps) {
  const { addItem } = useCart();

  const handleAddToCart = () => {
    addItem(product);
    toast.success(`${product.name} added to cart!`);
  };

  return (
    <div className="card overflow-hidden group animate-fadeIn">
      {/* Image */}
      <div className="relative aspect-square overflow-hidden bg-bg-tertiary">
        <img
          src={product.image}
          alt={product.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
        <div className="absolute top-3 left-3">
          <span className="px-3 py-1 bg-bg-primary/80 backdrop-blur-sm text-xs font-medium text-text-secondary rounded-lg border border-border">
            {product.category}
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="p-4">
        <h3 className="font-semibold text-text-primary mb-1 line-clamp-1">
          {product.name}
        </h3>
        <p className="text-sm text-text-muted mb-4 line-clamp-2">
          {product.description}
        </p>

        {/* Price - USD Only */}
        <div className="flex items-end justify-between mb-4">
          <p className="text-2xl font-bold text-text-primary">
            ${product.price.toFixed(2)}
          </p>
        </div>

        {/* Add to Cart Button */}
        <button
          onClick={handleAddToCart}
          className="w-full py-3 px-4 btn-primary font-medium rounded-xl flex items-center justify-center gap-2"
        >
          <svg
            className="w-5 h-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 6v6m0 0v6m0-6h6m-6 0H6"
            />
          </svg>
          Add to Cart
        </button>
      </div>
    </div>
  );
}
