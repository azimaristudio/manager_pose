import React from 'react';
import { Ruler, Shirt, Camera } from 'lucide-react';
import {
  HEIGHT_OPTIONS,
  WEIGHT_OPTIONS,
  BUST_WAIST_HIPS_OPTIONS,
  EYES_OPTIONS,
  HAIR_COLOR_OPTIONS,
  HAIR_LENGTH_OPTIONS,
  HAIR_TYPE_OPTIONS,
  SHIRT_SIZE_OPTIONS,
  MANNEQUIN_OPTIONS,
  SHOES_OPTIONS,
  SKIN_TONE_OPTIONS,
} from '../../data/talentFormOptions';
import { BODY_DETAIL_ROWS } from '../../utils/bodyDetailsUtils';
import { useTalentSettings } from '../../context/TalentSettingsContext';
import { ensureLegacyOption } from '../../utils/settingsUsageUtils';

const SELECT_CLASS =
  'w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#09090B] text-[#F4F4F5] border border-[#27272A] rounded-lg focus:border-[#FAFAFA]/45 outline-none transition-colors';

const INPUT_CLASS =
  'w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#09090B] text-[#F4F4F5] placeholder:text-[#A1A1AA] border border-[#27272A] rounded-lg focus:border-[#FAFAFA]/45 outline-none transition-colors';

export default function MeasurementsForm({ formData, onNestedChange }) {
  const { measurements } = formData;
  const {
    eyesOptions,
    hairColorOptions,
    hairLengthOptions,
    hairTypeOptions,
    skinToneOptions,
  } = useTalentSettings();

  const handleField = (field, value) => {
    onNestedChange('measurements', field, value);
  };

  return (
    <div className="space-y-5">
      {/* 1. Medidas */}
      <div className="bg-[#141417] border border-[#27272A] rounded-xl p-5 shadow-xs">
        <div className="flex items-center gap-2 pb-3 mb-4 border-b border-[#27272A]">
          <Ruler className="w-4 h-4 text-[#F4F4F5] shrink-0" />
          <h3 className="text-sm font-semibold text-white">Medidas</h3>
        </div>

        <div className="space-y-2.5">
          {[
            { field: 'height', label: 'Altura', options: HEIGHT_OPTIONS },
            { field: 'weight', label: 'Peso', options: WEIGHT_OPTIONS },
            {
              field: 'bust',
              label: 'Busto / Tórax',
              options: BUST_WAIST_HIPS_OPTIONS,
            },
            {
              field: 'waist',
              label: 'Cintura',
              options: BUST_WAIST_HIPS_OPTIONS,
            },
            {
              field: 'hips',
              label: 'Quadril',
              options: BUST_WAIST_HIPS_OPTIONS,
            },
            { field: 'eyes', label: 'Olhos', options: eyesOptions },
            { field: 'hairColor', label: 'Cabelo', options: hairColorOptions },
          ].map(({ field, label, options }) => (
            <div key={field} className="grid grid-cols-12 items-center gap-2">
              <label className="col-span-5 text-xs font-medium text-[#A1A1AA]">
                {label}
              </label>
              <div className="col-span-7">
                <select
                  value={measurements[field]}
                  onChange={(e) => handleField(field, e.target.value)}
                  className={SELECT_CLASS}
                >
                  <option value="">Selecione</option>
                  {ensureLegacyOption(options, measurements[field]).map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ))}

          {/* Cor de Cabelo */}
          <div className="grid grid-cols-12 items-center gap-2 py-1">
            <label className="col-span-5 text-xs font-medium text-[#A1A1AA]">
              Cor de Cabelo
            </label>
            <div className="col-span-7 flex items-center gap-4">
              {[
                { value: 'natural', label: 'natural' },
                { value: 'colorido', label: 'colorido' },
              ].map((opt) => (
                <label
                  key={opt.value}
                  className="inline-flex items-center gap-1.5 text-xs text-white cursor-pointer"
                >
                  <input
                    type="radio"
                    name="hairDye"
                    value={opt.value}
                    checked={measurements.hairDye === opt.value}
                    onChange={(e) => handleField('hairDye', e.target.value)}
                    className="accent-[#FAFAFA] cursor-pointer"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </div>

          {[
            {
              field: 'hairLength',
              label: 'Tamanho do Cabelo',
              options: hairLengthOptions,
            },
            {
              field: 'hairType',
              label: 'Tipo de Cabelo',
              options: hairTypeOptions,
            },
            { field: 'shirt', label: 'Camisa', options: SHIRT_SIZE_OPTIONS },
            {
              field: 'mannequin',
              label: 'Manequim',
              options: MANNEQUIN_OPTIONS,
            },
            { field: 'shoes', label: 'Sapato', options: SHOES_OPTIONS },
          ].map(({ field, label, options }) => (
            <div key={field} className="grid grid-cols-12 items-center gap-2">
              <label className="col-span-5 text-xs font-medium text-[#A1A1AA]">
                {label}
              </label>
              <div className="col-span-7">
                <select
                  value={measurements[field]}
                  onChange={(e) => handleField(field, e.target.value)}
                  className={SELECT_CLASS}
                >
                  <option value="">Selecione</option>
                  {ensureLegacyOption(options, measurements[field]).map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 2. Detalhes de corpo */}
      <div className="bg-[#141417] border border-[#27272A] rounded-xl p-5 shadow-xs">
        <div className="flex items-center gap-2 pb-3 mb-4 border-b border-[#27272A]">
          <Shirt className="w-4 h-4 text-[#F4F4F5] shrink-0" />
          <h3 className="text-sm font-semibold text-white">Detalhes de corpo</h3>
        </div>

        <div className="space-y-3">
          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-4 text-xs font-medium text-[#A1A1AA]">
              Tom da Pele
            </label>
            <div className="col-span-8">
              <select
                value={measurements.skinTone}
                onChange={(e) => handleField('skinTone', e.target.value)}
                className={SELECT_CLASS}
              >
                <option value="">Selecione</option>
                {ensureLegacyOption(skinToneOptions, measurements.skinTone).map(
                  (opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  )
                )}
              </select>
            </div>
          </div>

          {BODY_DETAIL_ROWS.map((row) => {
            const flagValue = measurements[row.flagField] || 'no';
            const notesValue = measurements[row.notesField] || '';

            return (
              <div
                key={row.key}
                className="grid grid-cols-12 items-center gap-2"
              >
                <label className="col-span-12 sm:col-span-4 text-xs font-medium text-[#A1A1AA]">
                  {row.label}
                </label>
                <div className="col-span-12 sm:col-span-8 flex items-center gap-3">
                  <div className="w-[104px] flex items-center gap-3 shrink-0">
                    {[
                      { value: 'yes', label: 'Sim' },
                      { value: 'no', label: 'Não' },
                    ].map((opt) => (
                      <label
                        key={opt.value}
                        className="inline-flex items-center gap-1.5 text-xs text-[#F4F4F5] cursor-pointer"
                      >
                        <input
                          type="radio"
                          name={row.flagField}
                          value={opt.value}
                          checked={flagValue === opt.value}
                          onChange={(e) => {
                            const nextFlag = e.target.value;
                            handleField(row.flagField, nextFlag);
                            if (row.legacyField) {
                              handleField(
                                row.legacyField,
                                nextFlag === 'yes'
                                  ? notesValue.trim() || 'Sim'
                                  : ''
                              );
                            }
                          }}
                          className="accent-[#FAFAFA] cursor-pointer"
                        />
                        <span>{opt.label}</span>
                      </label>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={notesValue}
                    onChange={(e) => {
                      const nextNotes = e.target.value;
                      handleField(row.notesField, nextNotes);
                      if (nextNotes.trim().length > 0 && flagValue !== 'yes') {
                        handleField(row.flagField, 'yes');
                      }
                      if (row.legacyField) {
                        const effectiveFlag =
                          nextNotes.trim().length > 0 ? 'yes' : flagValue;
                        handleField(
                          row.legacyField,
                          effectiveFlag === 'yes'
                            ? nextNotes.trim() || 'Sim'
                            : ''
                        );
                      }
                    }}
                    placeholder={row.placeholder}
                    className={`flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-[#09090B] text-[#F4F4F5] placeholder:text-[#A1A1AA] border border-[#27272A] rounded-lg focus:border-[#FAFAFA]/45 outline-none transition-opacity ${
                      flagValue === 'no' ? 'opacity-60' : 'opacity-100'
                    }`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Restrições para sessão fotográfica */}
      <div className="bg-[#141417] border border-[#27272A] rounded-xl p-5 shadow-xs">
        <div className="flex items-center gap-2 pb-3 mb-4 border-b border-[#27272A]">
          <Camera className="w-4 h-4 text-[#F4F4F5] shrink-0" />
          <h3 className="text-sm font-semibold text-white">
            Restrições para sessão fotográfica
          </h3>
        </div>

        <div className="space-y-3">
          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-4 text-xs font-medium text-[#A1A1AA]">
              Topless
            </label>
            <div className="col-span-8 flex items-center gap-4">
              {[
                { value: 'yes', label: 'Sim' },
                { value: 'no', label: 'Não' },
              ].map((opt) => (
                <label
                  key={opt.value}
                  className="inline-flex items-center gap-1.5 text-xs text-white cursor-pointer"
                >
                  <input
                    type="radio"
                    name="toplessRestriction"
                    value={opt.value}
                    checked={measurements.toplessRestriction === opt.value}
                    onChange={(e) =>
                      handleField('toplessRestriction', e.target.value)
                    }
                    className="accent-[#FAFAFA] cursor-pointer"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-4 text-xs font-medium text-[#A1A1AA]">
              Nudez total
            </label>
            <div className="col-span-8 flex items-center gap-4">
              {[
                { value: 'yes', label: 'Sim' },
                { value: 'no', label: 'Não' },
              ].map((opt) => (
                <label
                  key={opt.value}
                  className="inline-flex items-center gap-1.5 text-xs text-white cursor-pointer"
                >
                  <input
                    type="radio"
                    name="fullNudityRestriction"
                    value={opt.value}
                    checked={measurements.fullNudityRestriction === opt.value}
                    onChange={(e) =>
                      handleField('fullNudityRestriction', e.target.value)
                    }
                    className="accent-[#FAFAFA] cursor-pointer"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
