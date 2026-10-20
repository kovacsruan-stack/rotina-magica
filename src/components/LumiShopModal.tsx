import React, { useState } from 'react';
import {
  Sparkles,
  Star,
  X,
  Check,
  ShoppingBag,
  Shirt,
  Lock,
  Layers
} from 'lucide-react';
import type {
  ChildProfile,
  FamilySnapshot,
  LumiAccessoryId,
  LumiCustomization,
  LumiSceneryId
} from '../domain/types.ts';
import {
  LUMI_SHOP_ITEMS,
  LumiItemCategory,
  LumiShopItem,
  isItemUnlocked,
  DEFAULT_LUMI_CUSTOMIZATION
} from '../domain/lumiShop.ts';
import { calculateChildStarBalance } from '../domain/rules.ts';
import { LumiMascot, LumiExpression } from './LumiMascot.tsx';
import { api } from '../api.ts';
import { sfx } from '../utils/sfx.ts';
import { useI18n } from '../i18n/index.ts';

interface LumiShopModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeChild: ChildProfile;
  snapshot: FamilySnapshot;
  onRefresh: (snapshot: FamilySnapshot) => void;
}

export const LumiShopModal: React.FC<LumiShopModalProps> = ({
  isOpen,
  onClose,
  activeChild,
  snapshot,
  onRefresh
}) => {
  const { lang, t } = useI18n();
  const [activeTab, setActiveTab] = useState<'shop' | 'wardrobe'>('shop');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [isProcessing, setIsProcessing] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [previewExpression, setPreviewExpression] = useState<LumiExpression>('happy');

  if (!isOpen) return null;

  const customization: LumiCustomization =
    activeChild.lumiCustomization || { ...DEFAULT_LUMI_CUSTOMIZATION };

  const starBalance = calculateChildStarBalance(
    snapshot.transactions,
    activeChild.id,
    snapshot.family.id
  );

  const categories = [
    { id: 'all', label: lang === 'en-US' ? 'All Items' : 'Todos os Itens', icon: Layers },
    { id: 'scenery', label: lang === 'en-US' ? 'Sceneries' : 'Cenários', icon: Sparkles },
    { id: 'head', label: lang === 'en-US' ? 'Hats & Crowns' : 'Chapéus & Coroas', icon: Sparkles },
    { id: 'face', label: lang === 'en-US' ? 'Glasses' : 'Óculos Divertidos', icon: Sparkles },
    { id: 'neck', label: lang === 'en-US' ? 'Capes & Bows' : 'Capas & Laços', icon: Sparkles },
    { id: 'hand', label: lang === 'en-US' ? 'Magic Wands' : 'Varinhas & Mágica', icon: Sparkles }
  ];

  const filteredItems = selectedCategory === 'all'
    ? LUMI_SHOP_ITEMS
    : LUMI_SHOP_ITEMS.filter((it) => it.category === selectedCategory);

  const handleBuy = async (item: LumiShopItem) => {
    if (isProcessing) return;
    if (starBalance < item.costStars) {
      setFeedbackMsg({
        text:
          lang === 'en-US'
            ? `You need ${item.costStars - starBalance} more stars to unlock this!`
            : `Faltam ${item.costStars - starBalance} estrelas para desbloquear este item!`,
        type: 'error'
      });
      return;
    }

    setIsProcessing(true);
    setFeedbackMsg(null);
    try {
      const res = await api.buyLumiShopItem(activeChild.id, item.id);
      sfx.playPurchaseMagic();
      setPreviewExpression('celebrating');
      setTimeout(() => setPreviewExpression('happy'), 2500);
      onRefresh(res.snapshot);
      setFeedbackMsg({
        text:
          lang === 'en-US'
            ? `Woohoo! You unlocked "${item.nameEn}" and Lumi is wearing it!`
            : `Oba! Você desbloqueou "${item.name}" e a Lumi já vestiu! ✨`,
        type: 'success'
      });
    } catch (err) {
      setFeedbackMsg({
        text: err instanceof Error ? err.message : 'Erro ao comprar item.',
        type: 'error'
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleEquip = async (
    category: LumiItemCategory,
    itemId: LumiAccessoryId | LumiSceneryId | undefined
  ) => {
    if (isProcessing) return;
    setIsProcessing(true);
    setFeedbackMsg(null);

    const updates: Partial<LumiCustomization> = {};
    if (category === 'scenery') {
      updates.equippedScenery = (itemId as LumiSceneryId) || 'cozy_room';
    } else if (category === 'head') {
      updates.equippedHead = itemId as LumiAccessoryId | undefined;
    } else if (category === 'face') {
      updates.equippedFace = itemId as LumiAccessoryId | undefined;
    } else if (category === 'neck') {
      updates.equippedNeck = itemId as LumiAccessoryId | undefined;
    } else if (category === 'hand') {
      updates.equippedHand = itemId as LumiAccessoryId | undefined;
    }

    try {
      const res = await api.updateLumiCustomization(activeChild.id, updates);
      sfx.playEquipSound();
      setPreviewExpression('happy');
      onRefresh(res.snapshot);
    } catch (err) {
      setFeedbackMsg({
        text: err instanceof Error ? err.message : 'Erro ao equipar acessório.',
        type: 'error'
      });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lumi-shop-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
    >
      <div className="relative w-full max-w-3xl rounded-[2rem] bg-white shadow-2xl border border-amber-200 overflow-hidden my-auto flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="relative bg-gradient-to-r from-amber-400 via-orange-400 to-amber-500 p-4 sm:p-6 text-white shrink-0">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-xs shadow-inner">
                <Sparkles className="h-6 w-6 text-amber-100" />
              </div>
              <div>
                <h3 id="lumi-shop-title" className="text-xl sm:text-2xl font-black font-heading tracking-tight flex items-center gap-2">
                  <span>{lang === 'en-US' ? 'Lumi Magical Closet & Shop' : 'Lojinha Mágica da Lumi'}</span>
                  <span className="text-lg">✨</span>
                </h3>
                <p className="text-xs sm:text-sm font-medium text-amber-100">
                  {lang === 'en-US'
                    ? `Personalize Lumi with accessories and sceneries for ${activeChild.name}`
                    : `Personalize a Lumi com figurinos e cenários especiais para ${activeChild.name}`}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              title={lang === 'en-US' ? 'Close' : 'Fechar'}
              aria-label={lang === 'en-US' ? 'Close' : 'Fechar'}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 hover:bg-white/30 text-white transition active:scale-95"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Star Balance Pill */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/20">
            <div className="inline-flex items-center gap-2 rounded-2xl bg-white/95 px-4 py-1.5 text-amber-800 shadow-md font-mono-numbers">
              <Star className="h-5 w-5 fill-amber-500 text-amber-500 animate-pulse" />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {lang === 'en-US' ? 'Your Stars:' : 'Suas Estrelas:'}
              </span>
              <span className="text-lg font-black text-amber-600">{starBalance}</span>
            </div>

            {/* Navigation Tabs */}
            <div className="flex items-center gap-1.5 rounded-2xl bg-black/15 p-1 backdrop-blur-xs">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('shop');
                  setFeedbackMsg(null);
                }}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition ${
                  activeTab === 'shop'
                    ? 'bg-white text-orange-900 shadow-md'
                    : 'text-white hover:bg-white/10'
                }`}
              >
                <ShoppingBag className="h-4 w-4" />
                <span>{lang === 'en-US' ? 'Shop' : 'Comprar Itens'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('wardrobe');
                  setFeedbackMsg(null);
                }}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition ${
                  activeTab === 'wardrobe'
                    ? 'bg-white text-orange-900 shadow-md'
                    : 'text-white hover:bg-white/10'
                }`}
              >
                <Shirt className="h-4 w-4" />
                <span>{lang === 'en-US' ? 'Wardrobe' : 'Guarda-Roupa'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Feedback Message if any */}
        {feedbackMsg && (
          <div
            role="alert"
            className={`px-4 py-2.5 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shrink-0 ${
              feedbackMsg.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-b border-emerald-200'
                : 'bg-rose-50 text-rose-800 border-b border-rose-200'
            }`}
          >
            <Sparkles className="h-4 w-4 shrink-0" />
            <span>{feedbackMsg.text}</span>
          </div>
        )}

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {activeTab === 'shop' ? (
            /* TAB 1: SHOP */
            <div className="space-y-5">
              {/* Categories scroll row */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`whitespace-nowrap px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                      selectedCategory === cat.id
                        ? 'bg-amber-500 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              {/* Items Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
                {filteredItems.map((item) => {
                  const unlocked = isItemUnlocked(customization, item.id);
                  const canAfford = starBalance >= item.costStars;

                  return (
                    <div
                      key={item.id}
                      className={`relative rounded-2xl p-4 border transition flex flex-col justify-between ${
                        unlocked
                          ? 'bg-amber-50/50 border-amber-200'
                          : 'bg-white border-slate-200 hover:border-amber-300 hover:shadow-md'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-3xl p-1 rounded-xl bg-amber-100/70 inline-block shadow-xs">
                            {item.icon}
                          </span>
                          {item.badge && (
                            <span className="rounded-full bg-amber-200/80 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-900">
                              {item.badge}
                            </span>
                          )}
                          {unlocked && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-emerald-800">
                              <Check className="h-3 w-3" />
                              {lang === 'en-US' ? 'Unlocked' : 'Liberado'}
                            </span>
                          )}
                        </div>

                        <h4 className="mt-2.5 font-heading text-sm font-black text-slate-800">
                          {lang === 'en-US' ? item.nameEn : item.name}
                        </h4>
                        <p className="mt-1 text-xs text-slate-500 line-clamp-2 leading-relaxed">
                          {lang === 'en-US' ? item.descriptionEn : item.description}
                        </p>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1 text-amber-600 font-mono-numbers font-black text-sm">
                          <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                          <span>{item.costStars} {t('stars')}</span>
                        </div>

                        {unlocked ? (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTab('wardrobe');
                            }}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold text-amber-800 bg-amber-100 hover:bg-amber-200 transition"
                          >
                            {lang === 'en-US' ? 'Equip' : 'Vestir'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!canAfford || isProcessing}
                            onClick={() => handleBuy(item)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1 ${
                              canAfford
                                ? 'bg-amber-500 hover:bg-amber-600 text-white shadow-xs active:scale-95'
                                : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                            }`}
                          >
                            {!canAfford && <Lock className="h-3 w-3" />}
                            <span>{lang === 'en-US' ? 'Unlock' : 'Desbloquear'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* TAB 2: WARDROBE */
            <div className="space-y-6">
              {/* Mascot Live Preview */}
              <div className="relative rounded-3xl bg-gradient-to-br from-amber-100/60 via-orange-50 to-amber-200/40 p-6 flex flex-col sm:flex-row items-center justify-center gap-6 border border-amber-200 shadow-inner">
                <div className="relative flex items-center justify-center min-w-[160px]">
                  <LumiMascot
                    expression={previewExpression}
                    size="xl"
                    lang={lang}
                    customization={customization}
                    interactive
                    onClick={() => {
                      sfx.playLumiPop();
                      setPreviewExpression('celebrating');
                      setTimeout(() => setPreviewExpression('happy'), 1500);
                    }}
                  />
                </div>

                <div className="text-center sm:text-left space-y-1.5 max-w-sm">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-200/70 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-amber-900">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{lang === 'en-US' ? 'Live Preview' : 'Visual da Lumi'}</span>
                  </div>
                  <h4 className="font-heading text-lg font-black text-slate-800">
                    {lang === 'en-US' ? 'Tap an item to wear or remove!' : 'Toque em um item para vestir ou remover!'}
                  </h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {lang === 'en-US'
                      ? 'Combine hats, glasses, capes, and sceneries to create your unique magical companion.'
                      : 'Misture chapéus, óculos, capas e cenários para criar sua raposinha mágica única.'}
                  </p>
                </div>
              </div>

              {/* Equippable Sections */}
              <div className="space-y-5">
                {/* 1. Cenários */}
                <div>
                  <h5 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                    <span>🏠 {lang === 'en-US' ? 'Scenery / Room' : 'Cenário do Quarto'}</span>
                  </h5>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {LUMI_SHOP_ITEMS.filter((i) => i.category === 'scenery').map((sc) => {
                      const unlocked = isItemUnlocked(customization, sc.id);
                      const isEquipped = customization.equippedScenery === sc.id;

                      return (
                        <button
                          key={sc.id}
                          type="button"
                          disabled={!unlocked || isProcessing}
                          onClick={() => handleEquip('scenery', sc.id)}
                          className={`p-3 rounded-2xl border text-left transition flex flex-col justify-between ${
                            !unlocked
                              ? 'opacity-40 bg-slate-50 border-slate-200 cursor-not-allowed'
                              : isEquipped
                              ? 'bg-amber-100/90 border-amber-500 ring-2 ring-amber-400 ring-offset-1 shadow-sm'
                              : 'bg-white border-slate-200 hover:border-amber-300'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-2xl">{sc.icon}</span>
                            {isEquipped && <Check className="h-4 w-4 text-amber-600 stroke-[3]" />}
                          </div>
                          <span className="mt-2 text-xs font-bold text-slate-800 line-clamp-1">
                            {lang === 'en-US' ? sc.nameEn : sc.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Cabeça / Chapéus */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h5 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                      👑 {lang === 'en-US' ? 'Headwear' : 'Chapéus & Coroas'}
                    </h5>
                    {customization.equippedHead && (
                      <button
                        type="button"
                        onClick={() => handleEquip('head', undefined)}
                        className="text-[11px] font-bold text-rose-600 hover:underline"
                      >
                        {lang === 'en-US' ? 'Remove Hat' : 'Tirar Chapéu'}
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
                    {LUMI_SHOP_ITEMS.filter((i) => i.category === 'head').map((item) => {
                      const unlocked = isItemUnlocked(customization, item.id);
                      const isEquipped = customization.equippedHead === item.id;

                      return (
                        <button
                          key={item.id}
                          type="button"
                          disabled={!unlocked || isProcessing}
                          onClick={() => handleEquip('head', isEquipped ? undefined : (item.id as LumiAccessoryId))}
                          className={`p-3 rounded-2xl border text-left transition flex flex-col justify-between ${
                            !unlocked
                              ? 'opacity-40 bg-slate-50 border-slate-200 cursor-not-allowed'
                              : isEquipped
                              ? 'bg-amber-100/90 border-amber-500 ring-2 ring-amber-400 ring-offset-1 shadow-sm'
                              : 'bg-white border-slate-200 hover:border-amber-300'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-2xl">{item.icon}</span>
                            {isEquipped && <Check className="h-4 w-4 text-amber-600 stroke-[3]" />}
                          </div>
                          <span className="mt-2 text-xs font-bold text-slate-800 line-clamp-1">
                            {lang === 'en-US' ? item.nameEn : item.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Rosto / Óculos */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h5 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                      👓 {lang === 'en-US' ? 'Glasses' : 'Óculos'}
                    </h5>
                    {customization.equippedFace && (
                      <button
                        type="button"
                        onClick={() => handleEquip('face', undefined)}
                        className="text-[11px] font-bold text-rose-600 hover:underline"
                      >
                        {lang === 'en-US' ? 'Remove Glasses' : 'Tirar Óculos'}
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {LUMI_SHOP_ITEMS.filter((i) => i.category === 'face').map((item) => {
                      const unlocked = isItemUnlocked(customization, item.id);
                      const isEquipped = customization.equippedFace === item.id;

                      return (
                        <button
                          key={item.id}
                          type="button"
                          disabled={!unlocked || isProcessing}
                          onClick={() => handleEquip('face', isEquipped ? undefined : (item.id as LumiAccessoryId))}
                          className={`p-3 rounded-2xl border text-left transition flex flex-col justify-between ${
                            !unlocked
                              ? 'opacity-40 bg-slate-50 border-slate-200 cursor-not-allowed'
                              : isEquipped
                              ? 'bg-amber-100/90 border-amber-500 ring-2 ring-amber-400 ring-offset-1 shadow-sm'
                              : 'bg-white border-slate-200 hover:border-amber-300'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-2xl">{item.icon}</span>
                            {isEquipped && <Check className="h-4 w-4 text-amber-600 stroke-[3]" />}
                          </div>
                          <span className="mt-2 text-xs font-bold text-slate-800 line-clamp-1">
                            {lang === 'en-US' ? item.nameEn : item.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 4. Pescoço & Mão */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Pescoço */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h5 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                        🧣 {lang === 'en-US' ? 'Capes & Scarf' : 'Capas & Laços'}
                      </h5>
                      {customization.equippedNeck && (
                        <button
                          type="button"
                          onClick={() => handleEquip('neck', undefined)}
                          className="text-[11px] font-bold text-rose-600 hover:underline"
                        >
                          {lang === 'en-US' ? 'Remove' : 'Remover'}
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {LUMI_SHOP_ITEMS.filter((i) => i.category === 'neck').map((item) => {
                        const unlocked = isItemUnlocked(customization, item.id);
                        const isEquipped = customization.equippedNeck === item.id;

                        return (
                          <button
                            key={item.id}
                            type="button"
                            disabled={!unlocked || isProcessing}
                            onClick={() => handleEquip('neck', isEquipped ? undefined : (item.id as LumiAccessoryId))}
                            className={`p-2.5 rounded-2xl border text-left transition ${
                              !unlocked
                                ? 'opacity-40 bg-slate-50 border-slate-200 cursor-not-allowed'
                                : isEquipped
                                ? 'bg-amber-100/90 border-amber-500 ring-2 ring-amber-400 ring-offset-1 shadow-sm'
                                : 'bg-white border-slate-200 hover:border-amber-300'
                            }`}
                          >
                            <span className="text-xl inline-block">{item.icon}</span>
                            <span className="block mt-1 text-xs font-bold text-slate-800 line-clamp-1">
                              {lang === 'en-US' ? item.nameEn : item.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Mão */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h5 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                        🪄 {lang === 'en-US' ? 'Held Item' : 'Item de Mão'}
                      </h5>
                      {customization.equippedHand && (
                        <button
                          type="button"
                          onClick={() => handleEquip('hand', undefined)}
                          className="text-[11px] font-bold text-rose-600 hover:underline"
                        >
                          {lang === 'en-US' ? 'Remove' : 'Remover'}
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {LUMI_SHOP_ITEMS.filter((i) => i.category === 'hand').map((item) => {
                        const unlocked = isItemUnlocked(customization, item.id);
                        const isEquipped = customization.equippedHand === item.id;

                        return (
                          <button
                            key={item.id}
                            type="button"
                            disabled={!unlocked || isProcessing}
                            onClick={() => handleEquip('hand', isEquipped ? undefined : (item.id as LumiAccessoryId))}
                            className={`p-2.5 rounded-2xl border text-left transition ${
                              !unlocked
                                ? 'opacity-40 bg-slate-50 border-slate-200 cursor-not-allowed'
                                : isEquipped
                                ? 'bg-amber-100/90 border-amber-500 ring-2 ring-amber-400 ring-offset-1 shadow-sm'
                                : 'bg-white border-slate-200 hover:border-amber-300'
                            }`}
                          >
                            <span className="text-xl inline-block">{item.icon}</span>
                            <span className="block mt-1 text-xs font-bold text-slate-800 line-clamp-1">
                              {lang === 'en-US' ? item.nameEn : item.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <p className="text-xs text-slate-500">
            {lang === 'en-US'
              ? 'Complete daily missions to earn stars and unlock all magic items!'
              : 'Complete suas missões para ganhar estrelas e colecionar tudo!'}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition active:scale-95 shadow-sm"
          >
            {lang === 'en-US' ? 'Done' : 'Pronto!'}
          </button>
        </div>
      </div>
    </div>
  );
};
