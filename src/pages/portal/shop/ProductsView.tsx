import { useMemo, useState } from "react";
import type { DragEvent, FormEvent } from "react";
import { formatINR } from "../../../lib/format";
import {
  DIETARY_TAGS,
  FOOD_TYPE_OPTIONS,
  INGREDIENT_SUGGESTIONS,
  PACKAGING_TYPES,
  SIZE_LABELS,
  STOCK_UNITS,
  WEEK_DAYS,
  calculateNutritionFromIngredients,
  categoryFieldConfig,
  describeSchedule,
  findIngredientReference,
  parseCsv,
  portalProductToRow,
  productStatusLabel,
} from "../../../lib/productCatalog";
import type { NutritionCalculation } from "../../../lib/productCatalog";
import { PRODUCT_CATEGORIES, isOfferActive, priceBreakdown, slugify } from "../../../lib/shopowner";
import { BUCKETS, removeUpload, storagePathFromUrl, shopSupabase as supabase, uploadImage } from "../../../lib/supabase";
import type { ShopOwnerData } from "../../../hooks/useShopOwnerData";
import type {
  FoodType,
  PortalProduct,
  PortalShop,
  ProductCategoryDetails,
  ProductIngredientRow,
  ProductSizeOption,
} from "../../../types/portal";
import { Icon } from "./ui";

interface IngredientDraft extends ProductIngredientRow {
  id: string;
}

interface SizeDraft extends ProductSizeOption {
  id: string;
}

interface ProductFormState {
  name: string;
  category: string;
  sku: string;
  foodType: FoodType;
  price: string;
  discount: string;
  offerLabel: string;
  offerStartsAt: string;
  offerEndsAt: string;
  shortDescription: string;
  detailedDescription: string;
  imageUrl: string;
  additionalImages: string[];
  servingSize: string;
  totalBowlWeight: string;
  calories: string;
  protein: string;
  carbs: string;
  fats: string;
  fiber: string;
  sugar: string;
  ingredientsText: string;
  ingredientDetails: IngredientDraft[];
  toppingsText: string;
  addonsText: string;
  dressingsText: string;
  allergensText: string;
  sizes: SizeDraft[];
  stock: string;
  stockUnit: string;
  dailyPrepLimit: string;
  lowStockThreshold: string;
  prepTimeMinutes: string;
  freshnessInfo: string;
  bestBefore: string;
  availabilityDays: string[];
  availabilityFrom: string;
  availabilityTo: string;
  packagingType: string;
  containerSize: string;
  packagingCharges: string;
  storageInstructions: string;
  shelfLife: string;
  dietaryTags: string[];
  isFeatured: boolean;
  isNewArrival: boolean;
  isBestSeller: boolean;
  isAvailable: boolean;
  categoryDetails: ProductCategoryDetails;
}

interface ProductsViewProps {
  data: ShopOwnerData;
  shop: PortalShop;
  notify: (message: string, tone?: "success" | "info" | "warning" | "error") => void;
}

const MAX_GALLERY_IMAGES = 6;
const MAX_IMAGE_BYTES = 6 * 1024 * 1024;

function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function emptyForm(): ProductFormState {
  return {
    name: "",
    category: PRODUCT_CATEGORIES[0],
    sku: "",
    foodType: "vegetarian",
    price: "",
    discount: "0",
    offerLabel: "",
    offerStartsAt: "",
    offerEndsAt: "",
    shortDescription: "",
    detailedDescription: "",
    imageUrl: "",
    additionalImages: [],
    servingSize: "",
    totalBowlWeight: "",
    calories: "",
    protein: "",
    carbs: "",
    fats: "",
    fiber: "",
    sugar: "",
    ingredientsText: "",
    ingredientDetails: [],
    toppingsText: "",
    addonsText: "",
    dressingsText: "",
    allergensText: "",
    sizes: [],
    stock: "20",
    stockUnit: "portion",
    dailyPrepLimit: "",
    lowStockThreshold: "5",
    prepTimeMinutes: "",
    freshnessInfo: "",
    bestBefore: "",
    availabilityDays: [],
    availabilityFrom: "",
    availabilityTo: "",
    packagingType: "",
    containerSize: "",
    packagingCharges: "0",
    storageInstructions: "",
    shelfLife: "",
    dietaryTags: [],
    isFeatured: false,
    isNewArrival: false,
    isBestSeller: false,
    isAvailable: true,
    categoryDetails: {},
  };
}

function formFromProduct(product: PortalProduct): ProductFormState {
  return {
    name: product.name,
    category: product.category,
    sku: product.sku || "",
    foodType: product.foodType,
    price: String(product.price),
    discount: String(product.discountPercent),
    offerLabel: product.offerLabel || "",
    offerStartsAt: toDateTimeInput(product.offerStartsAt),
    offerEndsAt: toDateTimeInput(product.offerEndsAt),
    shortDescription: product.shortDescription || product.description || "",
    detailedDescription: product.detailedDescription || "",
    imageUrl: product.imageUrl || "",
    additionalImages: product.additionalImages || [],
    servingSize: product.servingSize || "",
    totalBowlWeight: product.totalBowlWeight != null ? String(product.totalBowlWeight) : "",
    calories: product.calories != null ? String(product.calories) : "",
    protein: product.protein != null ? String(product.protein) : "",
    carbs: product.carbs != null ? String(product.carbs) : "",
    fats: product.fats != null ? String(product.fats) : "",
    fiber: product.fiber != null ? String(product.fiber) : "",
    sugar: product.sugar != null ? String(product.sugar) : "",
    ingredientsText: (product.ingredients || []).join(", "),
    ingredientDetails: (product.ingredientDetails || []).map((row) => ({ ...row, id: makeId() })),
    toppingsText: (product.toppings || []).join(", "),
    addonsText: (product.addons || []).join(", "),
    dressingsText: (product.dressings || []).join(", "),
    allergensText: (product.allergens || []).join(", "),
    sizes: (product.sizes || []).map((size) => ({ ...size, id: makeId() })),
    stock: String(product.stockQuantity),
    stockUnit: product.stockUnit || "portion",
    dailyPrepLimit: product.dailyPrepLimit != null ? String(product.dailyPrepLimit) : "",
    lowStockThreshold: String(product.lowStockThreshold ?? 5),
    prepTimeMinutes: product.prepTimeMinutes != null ? String(product.prepTimeMinutes) : "",
    freshnessInfo: product.freshnessInfo || "",
    bestBefore: product.bestBefore || "",
    availabilityDays: product.availabilitySchedule?.days || [],
    availabilityFrom: product.availabilitySchedule?.from || "",
    availabilityTo: product.availabilitySchedule?.to || "",
    packagingType: product.packagingType || "",
    containerSize: product.containerSize || "",
    packagingCharges: String(product.packagingCharges ?? 0),
    storageInstructions: product.storageInstructions || "",
    shelfLife: product.shelfLife || "",
    dietaryTags: product.dietaryTags || [],
    isFeatured: product.isFeatured,
    isNewArrival: product.isNewArrival,
    isBestSeller: product.isBestSeller,
    isAvailable: product.isAvailable,
    categoryDetails: { ...(product.categoryDetails || {}) },
  };
}

function optionalNumber(value: string): number | undefined {
  if (!value.trim()) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function toggleValue(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

function formatDate(value?: string): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function toDateTimeInput(value?: string): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function effectiveDiscount(product: PortalProduct): number {
  return isOfferActive(product) ? product.discountPercent : 0;
}

function productStatusTone(product: PortalProduct): string {
  if (product.isDeleted) return "shopx-pill--grey";
  if (!product.isAvailable || product.stockQuantity <= 0) return "shopx-pill--red";
  if (product.stockQuantity <= product.lowStockThreshold) return "shopx-pill--amber";
  return "shopx-pill--green";
}

function flagListOf(product: PortalProduct): string[] {
  const flags: string[] = [];
  if (product.isFeatured) flags.push("Featured");
  if (product.isNewArrival) flags.push("New arrival");
  if (product.isBestSeller) flags.push("Best seller");
  return flags;
}

function NutritionSummary({ calculation, onApply }: { calculation: NutritionCalculation; onApply: () => void }) {
  if (calculation.usedRows === 0) {
    return (
      <div className="shopx-nutrition-calc">
        <strong>Nutrition calculator</strong>
        <p>Add ingredients in grams to calculate energy and macros from the reference library.</p>
      </div>
    );
  }

  if (!calculation.totals) {
    return (
      <div className="shopx-nutrition-calc shopx-nutrition-calc--warning">
        <strong>Nutrition calculator</strong>
        <p>
          {calculation.unknown.length > 0
            ? `Add gram quantities for known ingredients to calculate. Unmatched: ${calculation.unknown.join(", ")}.`
            : "Add gram quantities to calculate nutrition."}
        </p>
        <small>{calculation.matched} of {calculation.usedRows} ingredient rows matched.</small>
      </div>
    );
  }

  const totals = calculation.totals;
  return (
    <div className="shopx-nutrition-calc">
      <div className="shopx-nutrition-calc__head">
        <div>
          <strong>Calculated from ingredients</strong>
          <small>{calculation.matched} ingredients · reference values per 100 g</small>
        </div>
        <button type="button" className="shopx-btn shopx-btn--soft shopx-btn--sm" onClick={onApply}>Use these values</button>
      </div>
      <div className="shopx-nutrition-calc__grid">
        <span><b>{totals.calories}</b> kcal</span>
        <span><b>{totals.protein}</b> g protein</span>
        <span><b>{totals.carbs}</b> g carbs</span>
        <span><b>{totals.fat}</b> g fat</span>
        <span><b>{totals.fiber}</b> g fiber</span>
        <span><b>{totals.sugar}</b> g sugar</span>
      </div>
    </div>
  );
}

export function ProductsView({ data, shop, notify }: ProductsViewProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<PortalProduct | null>(null);
  const [form, setForm] = useState<ProductFormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [uploadingMain, setUploadingMain] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PortalProduct | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [detailProduct, setDetailProduct] = useState<PortalProduct | null>(null);

  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dietFilter, setDietFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"newest" | "price-low" | "price-high" | "name">("newest");
  const [view, setView] = useState<"grid" | "list">("grid");

  const pricing = priceBreakdown(form.price, form.discount);
  const nutrition = useMemo(() => calculateNutritionFromIngredients(form.ingredientDetails), [form.ingredientDetails]);
  const categoryFields = categoryFieldConfig(form.category);

  const categories = useMemo(() => {
    const set = new Set<string>(PRODUCT_CATEGORIES);
    data.categories.filter((category) => category.isActive).forEach((category) => set.add(category.name));
    data.products.forEach((product) => set.add(product.category));
    return Array.from(set);
  }, [data.categories, data.products]);

  const filteredProducts = useMemo(() => {
    const search = query.trim().toLowerCase();
    const items = data.products.filter((product) => {
      if (search && !`${product.name} ${product.category} ${product.sku || ""} ${product.dietaryTags.join(" ")}`.toLowerCase().includes(search)) return false;
      if (categoryFilter !== "all" && product.category !== categoryFilter) return false;
      if (dietFilter !== "all" && product.diet !== dietFilter) return false;
      if (statusFilter === "archived") {
        if (!product.isDeleted) return false;
      } else {
        if (product.isDeleted) return false;
        if (statusFilter === "available" && (!product.isAvailable || product.stockQuantity <= 0)) return false;
        if (statusFilter === "sold-out" && product.isAvailable && product.stockQuantity > 0) return false;
        if (statusFilter === "low-stock" && !(product.isAvailable && product.stockQuantity > 0 && product.stockQuantity <= product.lowStockThreshold)) return false;
      }
      return true;
    });

    return [...items].sort((a, b) => {
      if (sortBy === "price-low") return priceBreakdown(a.price, effectiveDiscount(a)).finalPrice - priceBreakdown(b.price, effectiveDiscount(b)).finalPrice;
      if (sortBy === "price-high") return priceBreakdown(b.price, effectiveDiscount(b)).finalPrice - priceBreakdown(a.price, effectiveDiscount(a)).finalPrice;
      if (sortBy === "name") return a.name.localeCompare(b.name);
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [data.products, query, categoryFilter, dietFilter, statusFilter, sortBy]);

  const patch = (key: keyof ProductFormState, value: ProductFormState[keyof ProductFormState]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm());
    setFormOpen(true);
  };

  const openEdit = (product: PortalProduct) => {
    setEditing(product);
    setForm(formFromProduct(product));
    setFormOpen(true);
  };

  const updateCategoryField = (key: string, value: string, type: string) => {
    setForm((prev) => ({
      ...prev,
      categoryDetails: {
        ...prev.categoryDetails,
        [key]: type === "number" ? (value === "" ? "" : Number(value)) : value,
      },
    }));
  };

  const applyNutrition = () => {
    if (!nutrition.totals) return;
    setForm((prev) => ({
      ...prev,
      calories: String(nutrition.totals!.calories),
      protein: String(nutrition.totals!.protein),
      carbs: String(nutrition.totals!.carbs),
      fats: String(nutrition.totals!.fat),
      fiber: String(nutrition.totals!.fiber),
      sugar: String(nutrition.totals!.sugar),
    }));
  };

  const uploadProductImage = async (file: File): Promise<string | null> => {
    if (!file.type.startsWith("image/")) {
      notify("Choose a JPG, PNG or WebP image.", "info");
      return null;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      notify("Each image must be under 6 MB.", "info");
      return null;
    }
    const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const path = `${shop.id}/products/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
    const { url, error } = await uploadImage(BUCKETS.PRODUCT_IMAGES, path, file);
    if (error || !url) {
      notify(error?.message || "Image upload failed.", "info");
      return null;
    }
    return url;
  };

  const replaceMainImage = async (file: File) => {
    setUploadingMain(true);
    const url = await uploadProductImage(file);
    setUploadingMain(false);
    if (!url) return;
    const previous = form.imageUrl;
    patch("imageUrl", url);
    const previousPath = storagePathFromUrl(previous, BUCKETS.PRODUCT_IMAGES);
    if (previousPath) void removeUpload(BUCKETS.PRODUCT_IMAGES, previousPath);
    notify("Main product photo updated.", "success");
  };

  const addGalleryImages = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const slots = MAX_GALLERY_IMAGES - form.additionalImages.length;
    if (slots <= 0) {
      notify(`You can add up to ${MAX_GALLERY_IMAGES} extra photos.`, "info");
      return;
    }
    setUploadingGallery(true);
    const uploaded: string[] = [];
    for (const file of Array.from(files).slice(0, slots)) {
      const url = await uploadProductImage(file);
      if (url) uploaded.push(url);
    }
    setUploadingGallery(false);
    if (uploaded.length > 0) {
      setForm((prev) => ({ ...prev, additionalImages: [...prev.additionalImages, ...uploaded].slice(0, MAX_GALLERY_IMAGES) }));
      notify(`${uploaded.length} photo${uploaded.length === 1 ? "" : "s"} added.`, "success");
    }
  };

  const removeGalleryImage = (url: string) => {
    setForm((prev) => ({ ...prev, additionalImages: prev.additionalImages.filter((item) => item !== url) }));
    const path = storagePathFromUrl(url, BUCKETS.PRODUCT_IMAGES);
    if (path) void removeUpload(BUCKETS.PRODUCT_IMAGES, path);
  };

  const saveProduct = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.name.trim() || !form.price) return notify("Add a product name and price.", "info");
    const price = Number(form.price);
    const discount = Number(form.discount || 0);
    const stock = Number(form.stock || 0);
    const lowStock = Number(form.lowStockThreshold || 0);
    const packagingCharges = Number(form.packagingCharges || 0);
    if (!Number.isFinite(price) || price <= 0) return notify("Enter a price greater than 0.", "info");
    if (!Number.isFinite(discount) || discount < 0 || discount > 100) return notify("Discount must be between 0 and 100%.", "info");
    if (!Number.isFinite(stock) || stock < 0) return notify("Stock quantity cannot be negative.", "info");
    if (!Number.isFinite(lowStock) || lowStock < 0) return notify("Low stock threshold cannot be negative.", "info");
    if (!Number.isFinite(packagingCharges) || packagingCharges < 0) return notify("Packaging charges cannot be negative.", "info");

    const shortDescription = form.shortDescription.trim();
    const schedule = form.availabilityDays.length || form.availabilityFrom || form.availabilityTo
      ? {
          days: form.availabilityDays,
          from: form.availabilityFrom || undefined,
          to: form.availabilityTo || undefined,
        }
      : {};

    const payload = {
      shop_id: shop.id,
      name: form.name.trim(),
      slug: slugify(form.name) || `dish-${Date.now().toString(36)}`,
      category: form.category,
      food_type: form.foodType,
      diet: form.foodType === "non-vegetarian" ? "non-veg" : "veg",
      sku: form.sku.trim() || null,
      price,
      discount_percent: discount,
      offer_label: form.offerLabel.trim() || null,
      offer_starts_at: form.offerStartsAt ? new Date(form.offerStartsAt).toISOString() : null,
      offer_ends_at: form.offerEndsAt ? new Date(form.offerEndsAt).toISOString() : null,
      serving_size: form.servingSize.trim() || null,
      total_bowl_weight: optionalNumber(form.totalBowlWeight) ?? null,
      calories: optionalNumber(form.calories) ?? null,
      protein: optionalNumber(form.protein) ?? null,
      carbs: optionalNumber(form.carbs) ?? null,
      fats: optionalNumber(form.fats) ?? null,
      fiber: optionalNumber(form.fiber) ?? null,
      sugar: optionalNumber(form.sugar) ?? null,
      ingredients: parseCsv(form.ingredientsText),
      ingredient_details: form.ingredientDetails
        .filter((row) => row.name.trim())
        .map((row) => ({ name: row.name.trim(), quantity: Number(row.quantity) || 0, unit: row.unit || "g" })),
      toppings: parseCsv(form.toppingsText),
      addons: parseCsv(form.addonsText),
      dressings: parseCsv(form.dressingsText),
      allergens: parseCsv(form.allergensText),
      sizes: form.sizes
        .filter((size) => size.label.trim())
        .map((size) => ({ label: size.label.trim(), weight: size.weight.trim(), price: Number(size.price) || 0 })),
      stock_quantity: stock,
      stock_unit: form.stockUnit,
      daily_prep_limit: optionalNumber(form.dailyPrepLimit) ?? null,
      low_stock_threshold: lowStock,
      prep_time_minutes: optionalNumber(form.prepTimeMinutes) ?? null,
      freshness_info: form.freshnessInfo.trim() || null,
      best_before: form.bestBefore.trim() || null,
      availability_schedule: schedule,
      packaging_type: form.packagingType.trim() || null,
      container_size: form.containerSize.trim() || null,
      packaging_charges: packagingCharges,
      storage_instructions: form.storageInstructions.trim() || null,
      shelf_life: form.shelfLife.trim() || null,
      dietary_tags: form.dietaryTags,
      is_featured: form.isFeatured,
      is_new_arrival: form.isNewArrival,
      is_best_seller: form.isBestSeller,
      is_available: form.isAvailable,
      image_url: form.imageUrl.trim() || null,
      additional_images: form.additionalImages,
      description: shortDescription || form.detailedDescription.trim() || null,
      short_description: shortDescription || null,
      detailed_description: form.detailedDescription.trim() || null,
      category_details: form.categoryDetails,
      updated_at: new Date().toISOString(),
    };

    setSaving(true);
    const result = editing
      ? await supabase.from("products").update(payload).eq("id", editing.id).eq("shop_id", shop.id)
      : await supabase.from("products").insert([payload]);
    setSaving(false);

    if (result.error) {
      const message = result.error.message.toLowerCase().includes("duplicate")
        ? "That SKU is already used by another product in this shop."
        : result.error.message;
      return notify(message, "info");
    }

    setFormOpen(false);
    notify(editing ? "Product updated." : "Product added to your menu.", "success");
    void data.reload({ silent: true });
  };

  const toggleProduct = async (product: PortalProduct) => {
    const { error } = await supabase.from("products").update({ is_available: !product.isAvailable }).eq("id", product.id).eq("shop_id", shop.id);
    if (error) return notify(error.message, "info");
    data.setProducts((prev) => prev.map((item) => (item.id === product.id ? { ...item, isAvailable: !item.isAvailable } : item)));
    notify(`${product.name} is now ${product.isAvailable ? "sold out" : "available"}.`, "success");
  };

  const toggleFlag = async (product: PortalProduct, field: "isFeatured" | "isNewArrival" | "isBestSeller") => {
    const column = field === "isFeatured" ? "is_featured" : field === "isNewArrival" ? "is_new_arrival" : "is_best_seller";
    const next = !product[field];
    const { error } = await supabase.from("products").update({ [column]: next }).eq("id", product.id).eq("shop_id", shop.id);
    if (error) return notify(error.message, "info");
    data.setProducts((prev) => prev.map((item) => (item.id === product.id ? { ...item, [field]: next } : item)));
    notify(`${product.name} ${next ? "marked as" : "removed from"} ${field === "isFeatured" ? "featured" : field === "isNewArrival" ? "new arrival" : "best seller"}.`, "success");
  };

  const duplicateProduct = async (product: PortalProduct) => {
    const row = portalProductToRow(product);
    const name = `${product.name} copy`;
    row.shop_id = shop.id;
    row.name = name;
    row.slug = `${slugify(name) || "dish"}-${Date.now().toString(36)}`;
    row.sku = null;
    row.is_available = false;
    row.is_featured = false;
    row.is_new_arrival = false;
    row.is_best_seller = false;
    const { error } = await supabase.from("products").insert([row]);
    if (error) return notify(error.message, "info");
    notify(`${product.name} duplicated as a sold-out draft.`, "success");
    void data.reload({ silent: true });
  };

  const deleteProduct = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const deletedAt = new Date().toISOString();
    const { error } = await supabase
      .from("products")
      .update({ is_deleted: true, deleted_at: deletedAt, is_available: false })
      .eq("id", deleteTarget.id)
      .eq("shop_id", shop.id);
    setDeleting(false);
    if (error) return notify(error.message, "info");
    data.setProducts((prev) =>
      prev.map((item) => (item.id === deleteTarget.id ? { ...item, isDeleted: true, deletedAt, isAvailable: false } : item))
    );
    setDeleteTarget(null);
    setDetailProduct(null);
    notify(`${deleteTarget.name} archived. You can restore it anytime.`, "success");
    void data.reload({ silent: true });
  };

  const restoreProduct = async (product: PortalProduct) => {
    const { error } = await supabase
      .from("products")
      .update({ is_deleted: false, deleted_at: null })
      .eq("id", product.id)
      .eq("shop_id", shop.id);
    if (error) return notify(error.message, "info");
    data.setProducts((prev) =>
      prev.map((item) => (item.id === product.id ? { ...item, isDeleted: false, deletedAt: undefined } : item))
    );
    notify(`${product.name} restored to your menu.`, "success");
    void data.reload({ silent: true });
  };

  return (
    <div>
      <div className="shopx-sectionhead">
        <div>
          <span className="shopx-eyebrow">Menu</span>
          <h1>Products</h1>
          <p>Manage dishes, nutrition, pricing, photos and availability.</p>
        </div>
        <button type="button" className="shopx-btn shopx-btn--primary" onClick={openCreate}><Icon name="plus" size={16} /> Add Product</button>
      </div>

      {data.products.length > 0 && (
        <div className="shopx-products-toolbar">
          <label className="shopx-toolbar-field shopx-toolbar-field--search">
            <Icon name="search" size={15} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products, SKU or tags" aria-label="Search products" />
          </label>
          <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} aria-label="Filter by category">
            <option value="all">All categories</option>
            {categories.map((category) => <option key={category} value={category}>{category}</option>)}
          </select>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter by availability">
            <option value="all">All availability</option>
            <option value="available">Available</option>
            <option value="sold-out">Sold out</option>
            <option value="low-stock">Low stock</option>
            <option value="archived">Archived</option>
          </select>
          <select value={dietFilter} onChange={(event) => setDietFilter(event.target.value)} aria-label="Filter by diet">
            <option value="all">Veg &amp; non-veg</option>
            <option value="veg">Vegetarian</option>
            <option value="non-veg">Non-vegetarian</option>
          </select>
          <select value={sortBy} onChange={(event) => setSortBy(event.target.value as typeof sortBy)} aria-label="Sort products">
            <option value="newest">Newest first</option>
            <option value="price-low">Price: low to high</option>
            <option value="price-high">Price: high to low</option>
            <option value="name">Name A–Z</option>
          </select>
          <div className="shopx-viewtoggle" role="group" aria-label="Product layout">
            <button type="button" className={view === "grid" ? "is-active" : ""} onClick={() => setView("grid")} aria-label="Grid view"><Icon name="dashboard" size={15} /></button>
            <button type="button" className={view === "list" ? "is-active" : ""} onClick={() => setView("list")} aria-label="List view"><Icon name="menu" size={15} /></button>
          </div>
        </div>
      )}

      {data.products.length === 0 ? (
        <div className="shopx-card">
          <EmptyState icon="menu" title="Your menu is empty" text="Add your first product so customers can start ordering." />
          <button type="button" className="shopx-btn shopx-btn--primary" onClick={openCreate}>Add your first product</button>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="shopx-card">
          <EmptyState icon="search" title="No products match these filters" text="Try a different search or clear the filters." />
          <button type="button" className="shopx-btn shopx-btn--ghost" onClick={() => { setQuery(""); setCategoryFilter("all"); setStatusFilter("all"); setDietFilter("all"); }}>Clear filters</button>
        </div>
      ) : (
        <div className={`shopx-productgrid ${view === "list" ? "shopx-productgrid--list" : ""}`}>
          {filteredProducts.map((product) => {
            const price = priceBreakdown(product.price, effectiveDiscount(product));
            const flags = flagListOf(product);
            return (
              <article className="shopx-product" key={product.id}>
                <div className="shopx-product__image">
                  {product.imageUrl ? <img src={product.imageUrl} alt={product.name} /> : <span><Icon name="menu" size={24} /></span>}
                  <span className={`shopx-pill ${productStatusTone(product)}`}>{productStatusLabel(product)}</span>
                  {flags.length > 0 && <div className="shopx-product__badges">{flags.map((flag) => <span key={flag} className="shopx-pill shopx-pill--violet">{flag}</span>)}</div>}
                </div>
                <div className="shopx-product__body">
                  <div className="shopx-product__title">
                    <h3>{product.name}</h3>
                    <div className="shopx-product__pricing">
                      {price.hasDiscount && <s>{formatINR(price.originalPrice)}</s>}
                      <strong>{formatINR(price.finalPrice)}</strong>
                    </div>
                  </div>
                  <p>{product.shortDescription || product.description || product.category}</p>
                  <div className="shopx-product__meta">
                    <span>{product.category}</span>
                    <span>{product.stockQuantity} {product.stockUnit}{product.stockQuantity === 1 ? "" : "s"}</span>
                    {effectiveDiscount(product) > 0 && <span className="is-offer">{effectiveDiscount(product)}% off</span>}
                    {product.foodType === "vegan" && <span>Vegan</span>}
                    {product.calories != null && <span>{product.calories} kcal</span>}
                  </div>
                  <div className="shopx-product__flags">
                    <button type="button" className={`shopx-flag ${product.isFeatured ? "is-active" : ""}`} onClick={() => void toggleFlag(product, "isFeatured")}>Featured</button>
                    <button type="button" className={`shopx-flag ${product.isNewArrival ? "is-active" : ""}`} onClick={() => void toggleFlag(product, "isNewArrival")}>New</button>
                    <button type="button" className={`shopx-flag ${product.isBestSeller ? "is-active" : ""}`} onClick={() => void toggleFlag(product, "isBestSeller")}>Best seller</button>
                  </div>
                  {product.isDeleted ? (
                    <div className="shopx-product__actions shopx-product__actions--wrap">
                      <button type="button" className="shopx-btn shopx-btn--primary shopx-btn--sm" onClick={() => void restoreProduct(product)}><Icon name="refresh" size={14} /> Restore to menu</button>
                      <button type="button" className="shopx-btn shopx-btn--ghost shopx-btn--sm" onClick={() => setDetailProduct(product)}>Details</button>
                    </div>
                  ) : (
                    <>
                      <div className="shopx-product__actions shopx-product__actions--wrap">
                        <button type="button" className="shopx-btn shopx-btn--ghost shopx-btn--sm" onClick={() => openEdit(product)}><Icon name="edit" size={14} /> Edit</button>
                        <button type="button" className="shopx-btn shopx-btn--soft shopx-btn--sm" onClick={() => setDetailProduct(product)}>Details</button>
                        <button type="button" className="shopx-icon-btn" title="Duplicate product" aria-label={`Duplicate ${product.name}`} onClick={() => void duplicateProduct(product)}><Icon name="document" size={15} /></button>
                        <button type="button" className="shopx-icon-btn" title="Archive product" aria-label={`Archive ${product.name}`} onClick={() => setDeleteTarget(product)}><Icon name="trash" size={15} /></button>
                      </div>
                      <button type="button" className="shopx-product__availability" onClick={() => void toggleProduct(product)}>
                        {product.isAvailable ? "Mark sold out" : "Mark available"}
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {formOpen && (
        <div className="shopx-modal-layer">
          <form className="shopx-modal shopx-modal--wide shopx-productform" onSubmit={saveProduct}>
            <div className="shopx-modal__head">
              <div>
                <h2>{editing ? "Edit product" : "Add product"}</h2>
                <p>Changes appear on your live HealthyHub menu.</p>
              </div>
              <button type="button" className="shopx-icon-btn" onClick={() => setFormOpen(false)} aria-label="Close product form"><Icon name="close" size={18} /></button>
            </div>

            <div className="shopx-form shopx-productform__body">
              <details className="shopx-form-section" open>
                <summary><span>Basic information</span><small>Name, category, food type and description</small></summary>
                <div className="shopx-form-section__body">
                  <div className="shopx-form__grid">
                    <label>Product name<input required value={form.name} onChange={(event) => patch("name", event.target.value)} placeholder="Grilled chicken salad" /></label>
                    <label>Category<select value={form.category} onChange={(event) => patch("category", event.target.value)}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
                    <label>Food type<select value={form.foodType} onChange={(event) => patch("foodType", event.target.value as FoodType)}>{FOOD_TYPE_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
                    <label>SKU / product code<input value={form.sku} onChange={(event) => patch("sku", event.target.value)} placeholder="SAL-CHK-001" /><small>Optional, must be unique for your shop.</small></label>
                  </div>
                  <label>Short description<input value={form.shortDescription} onChange={(event) => patch("shortDescription", event.target.value)} placeholder="High-protein chicken salad with fresh greens" /><small>Shown on product cards and the customer menu.</small></label>
                  <label>Detailed description<textarea rows={3} value={form.detailedDescription} onChange={(event) => patch("detailedDescription", event.target.value)} placeholder="Describe the dish, portion and what makes it healthy." /></label>
                  {categoryFields.length > 0 && (
                    <div className="shopx-form__grid">
                      {categoryFields.map((field) => (
                        <label key={field.key} className={field.type === "textarea" ? "shopx-form__span2" : ""}>
                          {field.label}
                          {field.type === "textarea" ? (
                            <textarea rows={2} value={String(form.categoryDetails[field.key] ?? "")} onChange={(event) => updateCategoryField(field.key, event.target.value, field.type)} placeholder={field.placeholder} />
                          ) : field.type === "select" ? (
                            <select value={String(form.categoryDetails[field.key] ?? "")} onChange={(event) => updateCategoryField(field.key, event.target.value, field.type)}>
                              <option value="">Select</option>
                              {field.options?.map((option) => <option key={option}>{option}</option>)}
                            </select>
                          ) : (
                            <input type={field.type === "number" ? "number" : "text"} min={field.type === "number" ? "0" : undefined} value={String(form.categoryDetails[field.key] ?? "")} onChange={(event) => updateCategoryField(field.key, event.target.value, field.type)} placeholder={field.placeholder} />
                          )}
                          {field.help && <small>{field.help}</small>}
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              </details>

              <details className="shopx-form-section">
                <summary><span>Product images</span><small>Main photo and up to {MAX_GALLERY_IMAGES} additional photos</small></summary>
                <div className="shopx-form-section__body">
                  <div className="shopx-uploader">
                    <div className="shopx-uploader__preview">
                      {form.imageUrl ? <img src={form.imageUrl} alt="Product preview" /> : <span><Icon name="camera" size={26} /><small>No main photo</small></span>}
                    </div>
                    <div
                      className="shopx-uploader__drop"
                      onDragOver={(event: DragEvent<HTMLDivElement>) => event.preventDefault()}
                      onDrop={(event: DragEvent<HTMLDivElement>) => { event.preventDefault(); const file = event.dataTransfer.files?.[0]; if (file) void replaceMainImage(file); }}
                    >
                      <strong>Main product photo</strong>
                      <p>Drag and drop a JPG, PNG or WebP under 6 MB, or choose a file.</p>
                      <input id="product-main-image" type="file" accept="image/*" hidden onChange={(event) => { const file = event.target.files?.[0]; if (file) void replaceMainImage(file); event.target.value = ""; }} />
                      <div className="shopx-uploader__actions">
                        <label htmlFor="product-main-image" className="shopx-btn shopx-btn--soft shopx-btn--sm"><Icon name="upload" size={14} /> {uploadingMain ? "Uploading..." : form.imageUrl ? "Replace photo" : "Upload photo"}</label>
                        {form.imageUrl && <button type="button" className="shopx-btn shopx-btn--ghost shopx-btn--sm" onClick={() => { patch("imageUrl", ""); }}>Remove</button>}
                      </div>
                      <input value={form.imageUrl} onChange={(event) => patch("imageUrl", event.target.value)} placeholder="Or paste an image URL" />
                    </div>
                  </div>

                  <div
                    className="shopx-gallery"
                    onDragOver={(event: DragEvent<HTMLDivElement>) => event.preventDefault()}
                    onDrop={(event: DragEvent<HTMLDivElement>) => { event.preventDefault(); void addGalleryImages(event.dataTransfer.files); }}
                  >
                    {form.additionalImages.map((url) => (
                      <div className="shopx-gallery__item" key={url}>
                        <img src={url} alt="Additional product" />
                        <button type="button" className="shopx-gallery__remove" onClick={() => removeGalleryImage(url)} aria-label="Remove photo"><Icon name="close" size={13} /></button>
                      </div>
                    ))}
                    {form.additionalImages.length < MAX_GALLERY_IMAGES && (
                      <label className="shopx-gallery__add" htmlFor="product-gallery-images">
                        <Icon name="plus" size={18} />
                        <small>{uploadingGallery ? "Uploading..." : "Add photos"}</small>
                        <input id="product-gallery-images" type="file" accept="image/*" multiple hidden onChange={(event) => { void addGalleryImages(event.target.files); event.target.value = ""; }} />
                      </label>
                    )}
                  </div>
                  <small className="shopx-form__hint">Additional photos show in the product details gallery. Drag files onto this area to upload.</small>
                </div>
              </details>

              <details className="shopx-form-section">
                <summary><span>Ingredients &amp; nutrition</span><small>Recipe rows, allergens and calorie calculation</small></summary>
                <div className="shopx-form-section__body">
                  <label>Ingredients list<input value={form.ingredientsText} onChange={(event) => patch("ingredientsText", event.target.value)} placeholder="Chicken breast, lettuce, cherry tomato, olive oil" /><small>Comma separated, shown as a quick ingredient list.</small></label>

                  <div className="shopx-ingredient-editor">
                    <div className="shopx-ingredient-editor__head">
                      <div><strong>Ingredient quantities</strong><small>Use grams for automatic nutrition calculation.</small></div>
                      <button type="button" className="shopx-btn shopx-btn--soft shopx-btn--sm" onClick={() => patch("ingredientDetails", [...form.ingredientDetails, { id: makeId(), name: "", quantity: 0, unit: "g" }])}><Icon name="plus" size={13} /> Add ingredient</button>
                    </div>
                    {form.ingredientDetails.length === 0 ? (
                      <p className="shopx-form__hint">No ingredient rows yet. Add rows to calculate energy and macros.</p>
                    ) : (
                      <div className="shopx-ingredient-rows">
                        {form.ingredientDetails.map((row) => (
                          <div className="shopx-ingredient-row" key={row.id}>
                            <input list="shopx-ingredient-suggestions" value={row.name} onChange={(event) => patch("ingredientDetails", form.ingredientDetails.map((item) => item.id === row.id ? { ...item, name: event.target.value } : item))} placeholder="Ingredient name" aria-label="Ingredient name" />
                            <input type="number" min="0" step="1" value={row.quantity || ""} onChange={(event) => patch("ingredientDetails", form.ingredientDetails.map((item) => item.id === row.id ? { ...item, quantity: Number(event.target.value) } : item))} placeholder="Grams" aria-label="Ingredient quantity in grams" />
                            <select value={row.unit} onChange={(event) => patch("ingredientDetails", form.ingredientDetails.map((item) => item.id === row.id ? { ...item, unit: event.target.value } : item))} aria-label="Ingredient unit">
                              <option value="g">g</option>
                              <option value="ml">ml</option>
                              <option value="piece">piece</option>
                              <option value="tbsp">tbsp</option>
                              <option value="tsp">tsp</option>
                            </select>
                            <span className="shopx-ingredient-row__match">{findIngredientReference(row.name) ? <Icon name="check" size={14} /> : null}</span>
                            <button type="button" className="shopx-icon-btn" onClick={() => patch("ingredientDetails", form.ingredientDetails.filter((item) => item.id !== row.id))} aria-label="Remove ingredient"><Icon name="trash" size={14} /></button>
                          </div>
                        ))}
                      </div>
                    )}
                    <datalist id="shopx-ingredient-suggestions">
                      {INGREDIENT_SUGGESTIONS.map((name) => <option key={name} value={name} />)}
                    </datalist>
                    <NutritionSummary calculation={nutrition} onApply={applyNutrition} />
                  </div>

                  <div className="shopx-form__grid shopx-form__grid--three">
                    <label>Calories (kcal)<input type="number" min="0" value={form.calories} onChange={(event) => patch("calories", event.target.value)} /></label>
                    <label>Protein (g)<input type="number" min="0" step="0.1" value={form.protein} onChange={(event) => patch("protein", event.target.value)} /></label>
                    <label>Carbs (g)<input type="number" min="0" step="0.1" value={form.carbs} onChange={(event) => patch("carbs", event.target.value)} /></label>
                    <label>Fats (g)<input type="number" min="0" step="0.1" value={form.fats} onChange={(event) => patch("fats", event.target.value)} /></label>
                    <label>Fiber (g)<input type="number" min="0" step="0.1" value={form.fiber} onChange={(event) => patch("fiber", event.target.value)} /></label>
                    <label>Sugar (g)<input type="number" min="0" step="0.1" value={form.sugar} onChange={(event) => patch("sugar", event.target.value)} /></label>
                  </div>
                  <div className="shopx-form__grid">
                    <label>Serving size<input value={form.servingSize} onChange={(event) => patch("servingSize", event.target.value)} placeholder="350 g" /></label>
                    <label>Total bowl weight (g)<input type="number" min="0" value={form.totalBowlWeight} onChange={(event) => patch("totalBowlWeight", event.target.value)} /></label>
                  </div>
                  <div className="shopx-form__grid">
                    <label>Allergens<input value={form.allergensText} onChange={(event) => patch("allergensText", event.target.value)} placeholder="Nuts, dairy, gluten" /></label>
                    <label>Toppings<input value={form.toppingsText} onChange={(event) => patch("toppingsText", event.target.value)} placeholder="Chia seeds, coconut flakes" /></label>
                    <label>Add-ons<input value={form.addonsText} onChange={(event) => patch("addonsText", event.target.value)} placeholder="Extra paneer, avocado" /></label>
                    <label>Dressings<input value={form.dressingsText} onChange={(event) => patch("dressingsText", event.target.value)} placeholder="Tahini lemon, yogurt herb" /></label>
                  </div>
                </div>
              </details>

              <details className="shopx-form-section">
                <summary><span>Pricing &amp; sizes</span><small>Base price, discount, packaging and bowl sizes</small></summary>
                <div className="shopx-form-section__body">
                  <div className="shopx-form__grid">
                    <label>Price (₹)<input required type="number" min="1" value={form.price} onChange={(event) => patch("price", event.target.value)} /></label>
                    <label>Discount %<input type="number" min="0" max="100" step="1" value={form.discount} onChange={(event) => patch("discount", event.target.value)} /></label>
                    <label>Offer label<input value={form.offerLabel} onChange={(event) => patch("offerLabel", event.target.value)} placeholder="High protein" /></label>
                    <label>Offer starts<input type="datetime-local" value={form.offerStartsAt} onChange={(event) => patch("offerStartsAt", event.target.value)} /><small>Leave blank to start immediately.</small></label>
                    <label>Offer ends<input type="datetime-local" value={form.offerEndsAt} onChange={(event) => patch("offerEndsAt", event.target.value)} /><small>Leave blank to run until removed.</small></label>
                    <label>Packaging charges (₹)<input type="number" min="0" step="1" value={form.packagingCharges} onChange={(event) => patch("packagingCharges", event.target.value)} /><small>Charged separately at checkout.</small></label>
                  </div>
                  <div className={`shopx-pricepreview ${pricing.hasDiscount ? "is-discounted" : ""}`} aria-live="polite">
                    <div>
                      <span>Final price</span>
                      <strong>{formatINR(pricing.finalPrice)}</strong>
                      {pricing.hasDiscount && <s>{formatINR(pricing.originalPrice)}</s>}
                    </div>
                    <p>{pricing.hasDiscount ? `Customer saves ${formatINR(pricing.savings)} (${pricing.discountPercent}% off)` : "No discount applied"}</p>
                  </div>

                  <div className="shopx-size-editor">
                    <div className="shopx-ingredient-editor__head">
                      <div><strong>Size options</strong><small>Optional bowl sizes with their own price.</small></div>
                      <button type="button" className="shopx-btn shopx-btn--soft shopx-btn--sm" onClick={() => patch("sizes", [...form.sizes, { id: makeId(), label: "", weight: "", price: 0 }])}><Icon name="plus" size={13} /> Add size</button>
                    </div>
                    {form.sizes.length === 0 ? (
                      <p className="shopx-form__hint">Using the base price for every serving.</p>
                    ) : (
                      <div className="shopx-size-rows">
                        {form.sizes.map((size) => (
                          <div className="shopx-size-row" key={size.id}>
                            <select value={SIZE_LABELS.includes(size.label as typeof SIZE_LABELS[number]) ? size.label : "Custom"} onChange={(event) => patch("sizes", form.sizes.map((item) => item.id === size.id ? { ...item, label: event.target.value === "Custom" ? "" : event.target.value } : item))} aria-label="Size label">
                              {SIZE_LABELS.map((label) => <option key={label}>{label}</option>)}
                              <option value="Custom">Custom</option>
                            </select>
                            <input value={size.label} onChange={(event) => patch("sizes", form.sizes.map((item) => item.id === size.id ? { ...item, label: event.target.value } : item))} placeholder="Label" aria-label="Custom size label" />
                            <input value={size.weight} onChange={(event) => patch("sizes", form.sizes.map((item) => item.id === size.id ? { ...item, weight: event.target.value } : item))} placeholder="Weight, e.g. 350 g" aria-label="Size weight" />
                            <input type="number" min="0" value={size.price || ""} onChange={(event) => patch("sizes", form.sizes.map((item) => item.id === size.id ? { ...item, price: Number(event.target.value) } : item))} placeholder="Price" aria-label="Size price" />
                            <button type="button" className="shopx-icon-btn" onClick={() => patch("sizes", form.sizes.filter((item) => item.id !== size.id))} aria-label="Remove size"><Icon name="trash" size={14} /></button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </details>

              <details className="shopx-form-section">
                <summary><span>Inventory &amp; packaging</span><small>Stock, prep limits and storage guidance</small></summary>
                <div className="shopx-form-section__body">
                  <div className="shopx-form__grid">
                    <label>Stock quantity<input type="number" min="0" value={form.stock} onChange={(event) => patch("stock", event.target.value)} /></label>
                    <label>Stock unit<select value={form.stockUnit} onChange={(event) => patch("stockUnit", event.target.value)}>{STOCK_UNITS.map((unit) => <option key={unit}>{unit}</option>)}</select></label>
                    <label>Low stock alert at<input type="number" min="0" value={form.lowStockThreshold} onChange={(event) => patch("lowStockThreshold", event.target.value)} /></label>
                    <label>Daily prep limit<input type="number" min="0" value={form.dailyPrepLimit} onChange={(event) => patch("dailyPrepLimit", event.target.value)} placeholder="Optional" /></label>
                    <label>Preparation time (minutes)<input type="number" min="0" value={form.prepTimeMinutes} onChange={(event) => patch("prepTimeMinutes", event.target.value)} placeholder="15" /></label>
                    <label>Shelf life<input value={form.shelfLife} onChange={(event) => patch("shelfLife", event.target.value)} placeholder="Best consumed same day" /></label>
                    <label>Packaging type<select value={form.packagingType} onChange={(event) => patch("packagingType", event.target.value)}><option value="">Select packaging</option>{PACKAGING_TYPES.map((type) => <option key={type}>{type}</option>)}</select></label>
                    <label>Container size<input value={form.containerSize} onChange={(event) => patch("containerSize", event.target.value)} placeholder="750 ml bowl" /></label>
                    <label>Best before<input value={form.bestBefore} onChange={(event) => patch("bestBefore", event.target.value)} placeholder="4 hours after delivery" /></label>
                    <label>Freshness note<input value={form.freshnessInfo} onChange={(event) => patch("freshnessInfo", event.target.value)} placeholder="Prepared fresh after you order" /></label>
                  </div>
                  <label>Storage instructions<textarea rows={2} value={form.storageInstructions} onChange={(event) => patch("storageInstructions", event.target.value)} placeholder="Refrigerate immediately. Do not freeze." /></label>
                  <label className="shopx-checkline"><input type="checkbox" checked={form.isAvailable} onChange={(event) => patch("isAvailable", event.target.checked)} /> Product is available to order</label>
                </div>
              </details>

              <details className="shopx-form-section">
                <summary><span>Availability &amp; tags</span><small>Dietary labels, collection flags and serving days</small></summary>
                <div className="shopx-form-section__body">
                  <div>
                    <span className="shopx-form__label">Dietary tags</span>
                    <div className="shopx-chipgroup">
                      {DIETARY_TAGS.map((tag) => (
                        <button key={tag} type="button" className={`shopx-chip ${form.dietaryTags.includes(tag) ? "is-active" : ""}`} onClick={() => patch("dietaryTags", toggleValue(form.dietaryTags, tag))}>{tag}</button>
                      ))}
                    </div>
                  </div>
                  <div className="shopx-form__grid shopx-form__grid--three">
                    <label className="shopx-checkline"><input type="checkbox" checked={form.isFeatured} onChange={(event) => patch("isFeatured", event.target.checked)} /> Featured product</label>
                    <label className="shopx-checkline"><input type="checkbox" checked={form.isNewArrival} onChange={(event) => patch("isNewArrival", event.target.checked)} /> New arrival</label>
                    <label className="shopx-checkline"><input type="checkbox" checked={form.isBestSeller} onChange={(event) => patch("isBestSeller", event.target.checked)} /> Best seller</label>
                  </div>
                  <div>
                    <span className="shopx-form__label">Available days</span>
                    <div className="shopx-chipgroup">
                      {WEEK_DAYS.map((day) => (
                        <button key={day} type="button" className={`shopx-chip ${form.availabilityDays.includes(day) ? "is-active" : ""}`} onClick={() => patch("availabilityDays", toggleValue(form.availabilityDays, day))}>{day}</button>
                      ))}
                    </div>
                    <small className="shopx-form__hint">Leave all days unchecked to sell every day.</small>
                  </div>
                  <div className="shopx-form__grid">
                    <label>Available from<input type="time" value={form.availabilityFrom} onChange={(event) => patch("availabilityFrom", event.target.value)} /></label>
                    <label>Available until<input type="time" value={form.availabilityTo} onChange={(event) => patch("availabilityTo", event.target.value)} /></label>
                  </div>
                  <p className="shopx-form__hint">{describeSchedule({ days: form.availabilityDays, from: form.availabilityFrom, to: form.availabilityTo })}</p>
                </div>
              </details>
            </div>

            <div className="shopx-modal__actions">
              <button type="button" className="shopx-btn shopx-btn--ghost" onClick={() => setFormOpen(false)}>Cancel</button>
              <button type="submit" className="shopx-btn shopx-btn--primary" disabled={saving}>{saving ? "Saving..." : editing ? "Save changes" : "Add product"}</button>
            </div>
          </form>
        </div>
      )}

      {deleteTarget && (
        <div className="shopx-modal-layer">
          <div className="shopx-modal shopx-modal--sm" role="dialog" aria-modal="true" aria-label="Archive product">
            <div className="shopx-modal__head"><div><h2>Archive product?</h2><p>{deleteTarget.name} will be hidden from your menu and customer website. You can restore it later.</p></div><button type="button" className="shopx-icon-btn" onClick={() => setDeleteTarget(null)} aria-label="Close"><Icon name="close" size={18} /></button></div>
            <div className="shopx-modal__actions">
              <button type="button" className="shopx-btn shopx-btn--ghost" onClick={() => setDeleteTarget(null)}>Cancel</button>
              <button type="button" className="shopx-btn shopx-btn--danger" onClick={() => void deleteProduct()} disabled={deleting}>{deleting ? "Archiving..." : "Archive product"}</button>
            </div>
          </div>
        </div>
      )}

      {detailProduct && (
        <div className="shopx-modal-layer">
          <div className="shopx-modal shopx-modal--wide" role="dialog" aria-modal="true" aria-label={`${detailProduct.name} details`}>
            <div className="shopx-modal__head">
              <div><h2>{detailProduct.name}</h2><p>{detailProduct.category} · {detailProduct.foodType.replace("-", " ")}</p></div>
              <button type="button" className="shopx-icon-btn" onClick={() => setDetailProduct(null)} aria-label="Close details"><Icon name="close" size={18} /></button>
            </div>
            <div className="shopx-details">
              <div className="shopx-details__gallery">
                {[detailProduct.imageUrl, ...detailProduct.additionalImages].filter(Boolean).slice(0, 4).map((url, index) => (
                  <img key={`${url}-${index}`} src={url as string} alt={`${detailProduct.name} ${index + 1}`} />
                ))}
              </div>
              <div className="shopx-details__grid">
                <div><span>Price</span><strong>{formatINR(priceBreakdown(detailProduct.price, effectiveDiscount(detailProduct)).finalPrice)}</strong></div>
                <div><span>Status</span><strong>{productStatusLabel(detailProduct)}</strong></div>
                <div><span>Stock</span><strong>{detailProduct.stockQuantity} {detailProduct.stockUnit}</strong></div>
                <div><span>SKU</span><strong>{detailProduct.sku || "—"}</strong></div>
                <div><span>Calories</span><strong>{detailProduct.calories != null ? `${detailProduct.calories} kcal` : "—"}</strong></div>
                <div><span>Protein</span><strong>{detailProduct.protein != null ? `${detailProduct.protein} g` : "—"}</strong></div>
                <div><span>Carbs</span><strong>{detailProduct.carbs != null ? `${detailProduct.carbs} g` : "—"}</strong></div>
                <div><span>Fats</span><strong>{detailProduct.fats != null ? `${detailProduct.fats} g` : "—"}</strong></div>
                <div><span>Fiber</span><strong>{detailProduct.fiber != null ? `${detailProduct.fiber} g` : "—"}</strong></div>
                <div><span>Sugar</span><strong>{detailProduct.sugar != null ? `${detailProduct.sugar} g` : "—"}</strong></div>
                <div><span>Preparation</span><strong>{detailProduct.prepTimeMinutes != null ? `${detailProduct.prepTimeMinutes} min` : "—"}</strong></div>
                <div><span>Availability</span><strong>{describeSchedule(detailProduct.availabilitySchedule)}</strong></div>
                <div><span>Packaging</span><strong>{detailProduct.packagingType || "—"}{detailProduct.packagingCharges ? ` · ${formatINR(detailProduct.packagingCharges)}` : ""}</strong></div>
                <div><span>Shelf life</span><strong>{detailProduct.shelfLife || "—"}</strong></div>
                <div><span>Best before</span><strong>{detailProduct.bestBefore || "—"}</strong></div>
                <div><span>Created</span><strong>{formatDate(detailProduct.createdAt)}</strong></div>
              </div>

              {(detailProduct.shortDescription || detailProduct.detailedDescription) && (
                <div className="shopx-details__block">
                  <h3>Description</h3>
                  <p>{detailProduct.detailedDescription || detailProduct.shortDescription}</p>
                </div>
              )}

              {(detailProduct.sizes.length > 0 || detailProduct.dietaryTags.length > 0) && (
                <div className="shopx-details__block">
                  <h3>Sizes &amp; tags</h3>
                  {detailProduct.sizes.length > 0 && <div className="shopx-chipgroup">{detailProduct.sizes.map((size) => <span key={`${size.label}-${size.weight}`} className="shopx-chip is-static">{size.label}{size.weight ? ` · ${size.weight}` : ""}{size.price ? ` · ${formatINR(size.price)}` : ""}</span>)}</div>}
                  {detailProduct.dietaryTags.length > 0 && <div className="shopx-chipgroup">{detailProduct.dietaryTags.map((tag) => <span key={tag} className="shopx-chip is-static">{tag}</span>)}</div>}
                </div>
              )}

              {(detailProduct.ingredientDetails.length > 0 || (detailProduct.ingredients || []).length > 0) && (
                <div className="shopx-details__block">
                  <h3>Ingredients</h3>
                  {detailProduct.ingredientDetails.length > 0 ? (
                    <ul className="shopx-details__list">
                      {detailProduct.ingredientDetails.map((row, index) => <li key={`${row.name}-${index}`}><span>{row.name}</span><strong>{row.quantity} {row.unit}</strong></li>)}
                    </ul>
                  ) : (
                    <p>{(detailProduct.ingredients || []).join(", ")}</p>
                  )}
                </div>
              )}

              {(detailProduct.allergens.length > 0 || detailProduct.toppings.length > 0 || detailProduct.addons.length > 0 || detailProduct.dressings.length > 0) && (
                <div className="shopx-details__block">
                  <h3>Allergens, toppings &amp; add-ons</h3>
                  <p>{[detailProduct.allergens.length ? `Allergens: ${detailProduct.allergens.join(", ")}` : "", detailProduct.toppings.length ? `Toppings: ${detailProduct.toppings.join(", ")}` : "", detailProduct.addons.length ? `Add-ons: ${detailProduct.addons.join(", ")}` : "", detailProduct.dressings.length ? `Dressings: ${detailProduct.dressings.join(", ")}` : ""].filter(Boolean).join(" · ")}</p>
                </div>
              )}

              {(detailProduct.storageInstructions || detailProduct.freshnessInfo) && (
                <div className="shopx-details__block">
                  <h3>Storage &amp; freshness</h3>
                  {detailProduct.storageInstructions && <p>{detailProduct.storageInstructions}</p>}
                  {detailProduct.freshnessInfo && <p>{detailProduct.freshnessInfo}</p>}
                </div>
              )}
            </div>
            <div className="shopx-modal__actions">
              <button type="button" className="shopx-btn shopx-btn--ghost" onClick={() => setDetailProduct(null)}>Close</button>
              {detailProduct.isDeleted ? (
                <button type="button" className="shopx-btn shopx-btn--primary" onClick={() => { void restoreProduct(detailProduct); setDetailProduct(null); }}><Icon name="refresh" size={14} /> Restore product</button>
              ) : (
                <button type="button" className="shopx-btn shopx-btn--primary" onClick={() => { setDetailProduct(null); openEdit(detailProduct); }}><Icon name="edit" size={14} /> Edit product</button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function EmptyState({ icon, title, text }: { icon: "menu" | "search"; title: string; text: string }) {
  return (
    <div className={`shopx-empty ${icon === "search" ? "shopx-empty--compact" : ""}`}>
      <span><Icon name={icon} size={24} /></span>
      <div><strong>{title}</strong><p>{text}</p></div>
    </div>
  );
}
