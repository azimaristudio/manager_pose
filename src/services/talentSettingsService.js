import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db } from '../firebase';
import { logActivity } from './auditLogService';
import { ETHNICITY_OPTIONS } from '../constants/ethnicityOptions';
import {
  CATEGORY_OPTIONS,
  EYES_OPTIONS,
  GENDER_IDENTITY_OPTIONS,
  HAIR_COLOR_OPTIONS,
  HAIR_LENGTH_OPTIONS,
  HAIR_TYPE_OPTIONS,
  SKILLS_BY_GROUP,
  SKIN_TONE_OPTIONS,
  TAG_OPTIONS,
} from '../data/talentFormOptions';
import { DEFAULT_SELECTED_SPEC_IDS } from '../utils/compositeMeasurements';

const SETTINGS_COLLECTION = 'app_settings';
const SETTINGS_DOC_ID = 'talent_catalog';

const DEFAULT_TAG_COLORS = {
  commercial: '#3ab565',
  fashion: '#27272A',
  curve: '#9333ea',
  kids: '#f8b400',
  new_face: '#f06711',
};

export const DEFAULT_PROFILE_ATTRIBUTE_SECTIONS = [
  {
    id: 'foto-de-perfil',
    title: 'Foto de Perfil',
    fields: [
      { id: 'fp-1', name: 'Foto de Perfil', flags: [true, true, false, false, false, false] },
    ],
  },
  {
    id: 'detalhes-de-corpo',
    title: 'Detalhes de corpo',
    fields: [
      { id: 'dc-1', name: 'Tom da Pele', flags: [true, false, true, false, true, false] },
      { id: 'dc-2', name: 'Cicatrizes', flags: [true, false, false, false, false, false] },
      { id: 'dc-3', name: 'Tatuagem', isGroupHeader: true, flags: [true, false, true, false, true, false] },
      { id: 'dc-4', name: 'Notas', isSubItem: true, flags: [true, false, true, false, true, false] },
      { id: 'dc-5', name: 'Piercing', isGroupHeader: true, flags: [true, false, true, false, true, false] },
      { id: 'dc-6', name: 'Notas', isSubItem: true, flags: [true, false, true, false, true, false] },
      { id: 'dc-7', name: 'Marcas de nascimento', flags: [true, false, false, false, false, false] },
      { id: 'dc-8', name: 'Restrições corporais', flags: [true, false, false, false, false, false] },
      { id: 'dc-9', name: 'Restrições alimentares', isGroupHeader: true, flags: [true, false, true, false, true, false] },
      { id: 'dc-10', name: 'Valor', isSubItem: true, flags: [true, false, true, false, true, false] },
      { id: 'dc-11', name: 'Notas', isSubItem: true, flags: [true, false, true, false, true, false] },
    ],
  },
  {
    id: 'contatos',
    title: 'Contatos',
    fields: [
      { id: 'ct-1', name: 'Relação', flags: [true, false, true, false, true, false] },
      { id: 'ct-2', name: 'Nome', flags: [true, false, true, false, true, false] },
      { id: 'ct-3', name: 'Telefone', flags: [true, false, true, false, true, false] },
      { id: 'ct-4', name: 'WhatsApp', flags: [false, false, false, false, false, false] },
      { id: 'ct-5', name: 'Email', flags: [false, false, false, false, false, false] },
      { id: 'ct-6', name: 'Endereço', flags: [false, false, false, false, false, false] },
      { id: 'ct-7', name: 'Data de Nascimento', flags: [false, false, false, false, false, false] },
      { id: 'ct-8', name: 'RG', flags: [false, false, false, false, false, false] },
      { id: 'ct-9', name: 'CNPJ', flags: [false, false, false, false, false, false] },
    ],
  },
  {
    id: 'info-basica',
    title: 'Info básica',
    fields: [
      { id: 'ib-1', name: 'Categorias', locked: true, flags: [false, false, false, false, false, false] },
      { id: 'ib-2', name: 'Departamentos', locked: true, flags: [false, false, false, false, false, false] },
      { id: 'ib-3', name: 'Etiquetas', locked: true, flags: [false, false, false, false, false, false] },
      { id: 'ib-4', name: 'Booker de referência', locked: true, flags: [false, false, false, false, false, false] },
      { id: 'ib-5', name: 'Status', locked: true, flags: [false, false, false, false, false, false] },
      { id: 'ib-6', name: 'Gênero', locked: true, flags: [false, false, true, true, true, true] },
      { id: 'ib-7', name: 'Identidade de Gênero', flags: [true, false, true, false, true, false] },
      { id: 'ib-8', name: 'Pronome', flags: [true, false, true, false, true, false] },
      { id: 'ib-9', name: 'Nome Artístico', locked: true, flags: [true, true, true, true, true, true] },
      { id: 'ib-10', name: 'Nome completo', flags: [true, true, true, true, true, true] },
      { id: 'ib-11', name: 'Nacionalidade', flags: [true, false, true, true, true, true] },
      { id: 'ib-12', name: 'Cidade de nascimento', flags: [true, false, true, false, true, false] },
      { id: 'ib-13', name: 'Idiomas', isGroupHeader: true, flags: [true, false, true, false, true, false] },
      { id: 'ib-14', name: 'Nível', isSubItem: true, flags: [true, false, true, false, true, false] },
      { id: 'ib-15', name: 'Sotaque', isSubItem: true, flags: [true, false, true, false, true, false] },
      { id: 'ib-16', name: 'Residência', isGroupHeader: true, flags: [true, false, true, true, true, true] },
      { id: 'ib-17', name: 'País', isSubItem: true, flags: [true, false, true, true, true, true] },
      { id: 'ib-18', name: 'Estado', isSubItem: true, flags: [true, false, true, true, true, true] },
      { id: 'ib-19', name: 'Cidade', isSubItem: true, flags: [true, false, true, true, true, true] },
      { id: 'ib-20', name: 'Endereço', isGroupHeader: true, flags: [true, false, true, true, true, true] },
      { id: 'ib-21', name: 'Endereço Atual', isSubItem: true, flags: [true, false, true, true, true, true] },
      { id: 'ib-22', name: 'Rua', isSubItem: true, flags: [true, false, true, true, true, true] },
      { id: 'ib-23', name: 'Número', isSubItem: true, flags: [true, false, true, true, true, true] },
      { id: 'ib-24', name: 'Bairro', isSubItem: true, flags: [true, false, true, true, true, true] },
      { id: 'ib-25', name: 'CEP', isSubItem: true, flags: [true, false, true, true, true, true] },
      { id: 'ib-26', name: 'Etnia', flags: [true, false, false, false, false, false] },
      { id: 'ib-27', name: 'Data de Nascimento', locked: true, flags: [false, false, true, true, true, true] },
      { id: 'ib-28', name: 'Email', locked: true, flags: [false, false, true, true, true, true] },
      { id: 'ib-29', name: 'Emails alternativos', isGroupHeader: true, flags: [true, false, false, false, false, false] },
      { id: 'ib-30', name: 'Etiqueta', isSubItem: true, flags: [true, false, false, false, false, false] },
      { id: 'ib-31', name: 'Telefones', isGroupHeader: true, flags: [true, false, true, false, true, false] },
      { id: 'ib-32', name: 'Notas', isSubItem: true, flags: [true, false, true, false, true, false] },
      { id: 'ib-33', name: 'Redes sociais', isGroupHeader: true, flags: [true, false, false, false, false, false] },
      { id: 'ib-34', name: 'models.com', isSubItem: true, flags: [true, false, false, false, false, false] },
      { id: 'ib-35', name: 'WhatsApp', isSubItem: true, flags: [true, false, false, false, false, false] },
      { id: 'ib-36', name: 'Facebook', isSubItem: true, flags: [true, false, false, false, false, false] },
      { id: 'ib-37', name: 'X (Twitter)', isSubItem: true, flags: [true, false, false, false, false, false] },
      { id: 'ib-38', name: 'Instagram', isSubItem: true, flags: [true, false, false, false, false, false] },
      { id: 'ib-39', name: 'Youtube', isSubItem: true, flags: [true, false, false, false, false, false] },
      { id: 'ib-40', name: 'Vimeo', isSubItem: true, flags: [true, false, false, false, false, false] },
      { id: 'ib-41', name: 'IMDB', isSubItem: true, flags: [true, false, false, false, false, false] },
      { id: 'ib-42', name: 'TikTok', isSubItem: true, flags: [true, false, false, false, false, false] },
      { id: 'ib-43', name: 'Snapchat', isSubItem: true, flags: [true, false, false, false, false, false] },
      { id: 'ib-44', name: 'Notas', locked: true, flags: [false, false, false, false, false, false] },
      { id: 'ib-45', name: 'Notas Pacotes', locked: true, flags: [false, false, false, false, false, false] },
    ],
  },
  {
    id: 'medidas',
    title: 'Medidas',
    fields: [
      { id: 'md-1', name: 'Altura', flags: [true, false, true, true, true, true] },
      { id: 'md-2', name: 'Busto', flags: [false, false, false, false, false, false] },
      { id: 'md-3', name: 'Tórax', flags: [false, false, false, false, false, false] },
      { id: 'md-4', name: 'Cintura', flags: [false, false, false, false, false, false] },
      { id: 'md-5', name: 'Quadril', flags: [false, false, false, false, false, false] },
      { id: 'md-6', name: 'Peso', flags: [true, false, true, false, true, false] },
      { id: 'md-7', name: 'Olhos', flags: [true, false, true, true, true, true] },
      { id: 'md-8', name: 'Cabelo', flags: [true, false, true, true, true, true] },
      { id: 'md-9', name: 'Cor de Cabelo', flags: [true, false, true, false, true, false] },
      { id: 'md-10', name: 'Tamanho do cabelo', flags: [true, false, true, true, true, true] },
      { id: 'md-11', name: 'Tipo de cabelo', flags: [true, false, true, true, true, true] },
      { id: 'md-12', name: 'Soutien', isGroupHeader: true, flags: [false, false, false, false, false, false] },
      { id: 'md-13', name: 'Número', isSubItem: true, flags: [false, false, false, false, false, false] },
      { id: 'md-14', name: 'Unidade', isSubItem: true, flags: [false, false, false, false, false, false] },
      { id: 'md-15', name: 'Bojo', flags: [false, false, false, false, false, false] },
      { id: 'md-16', name: 'Camisa', isGroupHeader: true, flags: [true, false, false, false, true, false] },
      { id: 'md-17', name: 'Tamanho', isSubItem: true, flags: [true, false, false, false, true, false] },
      { id: 'md-18', name: 'Número', isSubItem: true, flags: [true, false, false, false, true, false] },
      { id: 'md-19', name: 'Manequim', isGroupHeader: true, flags: [true, false, true, false, true, false] },
      { id: 'md-20', name: 'Cintura', isSubItem: true, flags: [true, false, true, false, true, false] },
      { id: 'md-21', name: 'Longo', isSubItem: true, flags: [true, false, true, false, true, false] },
      { id: 'md-22', name: 'Unidade', isSubItem: true, flags: [true, false, true, false, true, false] },
      { id: 'md-23', name: 'Sapato', isGroupHeader: true, flags: [true, true, true, false, true, false] },
      { id: 'md-24', name: 'Número', isSubItem: true, flags: [true, true, true, false, true, false] },
      { id: 'md-25', name: 'Número BIS', isSubItem: true, flags: [true, true, true, false, true, false] },
      { id: 'md-26', name: 'Unidade', isSubItem: true, flags: [true, true, true, false, true, false] },
    ],
  },
  {
    id: 'restricoes-sessao',
    title: 'Restrições para sessão fotográfica',
    fields: [
      { id: 'rs-1', name: 'Sem abaya', flags: [false, false, false, false, false, false] },
      { id: 'rs-2', name: 'Sem hijab', flags: [false, false, false, false, false, false] },
      { id: 'rs-3', name: 'Topless', flags: [true, false, false, false, false, false] },
      { id: 'rs-4', name: 'Nudez total', flags: [true, false, false, false, false, false] },
    ],
  },
  {
    id: 'habilidades',
    title: 'Habilidades',
    fields: [
      { id: 'hb-1', name: 'Esporte', flags: [true, false, true, false, true, false] },
      { id: 'hb-2', name: 'Dirige/Pilota', flags: [true, false, true, false, true, false] },
      { id: 'hb-3', name: 'Música', flags: [true, false, true, false, true, false] },
      { id: 'hb-4', name: 'Outras habilidades', flags: [true, false, true, false, true, false] },
    ],
  },
  {
    id: 'carreira',
    title: 'Carreira',
    fields: [
      { id: 'cr-1', name: 'Começo', flags: [false, false, false, false, false, false] },
      { id: 'cr-2', name: 'Experiência', flags: [false, false, false, false, false, false] },
      { id: 'cr-3', name: 'Principais trabalhos', flags: [false, false, false, false, false, false] },
      { id: 'cr-4', name: 'Outras habilidades', flags: [false, false, false, false, false, false] },
      { id: 'cr-5', name: 'Outras informações sobre a carreira', flags: [true, false, true, true, true, true] },
      { id: 'cr-6', name: 'Aceita fazer figuração', flags: [false, false, false, false, false, false] },
    ],
  },
  {
    id: 'info-administrativas',
    title: 'Informações administrativas',
    fields: [
      { id: 'ia-1', name: 'Estado Civil', flags: [true, false, true, true, true, true] },
      { id: 'ia-2', name: 'Filhos', isGroupHeader: true, flags: [true, false, true, false, true, false] },
      { id: 'ia-3', name: 'Notas', isSubItem: true, flags: [true, false, true, false, true, false] },
      { id: 'ia-4', name: 'Séries', flags: [false, false, false, false, false, false] },
      { id: 'ia-5', name: 'Carteira de Trabalho', flags: [false, false, false, false, false, false] },
      { id: 'ia-6', name: 'RG', flags: [true, false, true, true, true, true] },
      { id: 'ia-7', name: 'Órgão expedidor', flags: [false, false, false, false, false, false] },
      { id: 'ia-8', name: 'CPF', flags: [true, false, true, true, true, true] },
      { id: 'ia-9', name: 'Tipo de faturamento', isGroupHeader: true, flags: [true, false, true, false, true, false] },
      { id: 'ia-10', name: 'Razão social', isSubItem: true, flags: [true, false, true, false, true, false] },
      { id: 'ia-11', name: 'Nome Fantasia', isSubItem: true, flags: [true, false, true, false, true, false] },
      { id: 'ia-12', name: 'CNPJ', isSubItem: true, flags: [true, false, true, false, true, false] },
      { id: 'ia-13', name: 'Endereço de Faturamento', isSubItem: true, flags: [true, false, true, false, true, false] },
      { id: 'ia-14', name: 'Inscrição municipal', flags: [true, false, false, false, false, false] },
    ],
  },
  {
    id: 'comissoes',
    title: 'Comissões',
    fields: [
      { id: 'cm-1', name: 'Comissão', locked: true, flags: [false, false, false, false, false, false] },
      { id: 'cm-2', name: 'Tipo', isSubItem: true, locked: true, flags: [false, false, false, false, false, false] },
      { id: 'cm-3', name: 'Talento', isSubItem: true, locked: true, flags: [false, false, false, false, false, false] },
      { id: 'cm-4', name: 'Agência', isSubItem: true, locked: true, flags: [false, false, false, false, false, false] },
      { id: 'cm-5', name: 'Agência Mãe', locked: true, flags: [false, false, false, false, false, false] },
      { id: 'cm-6', name: 'Scouter', locked: true, flags: [false, false, false, false, false, false] },
    ],
  },
  {
    id: 'termos',
    title: 'Termos',
    fields: [
      { id: 'tm-1', name: 'Autorização de uso de imagem', flags: [true, true, true, true, true, true] },
    ],
  },
  {
    id: 'viagens',
    title: 'Viagens',
    fields: [
      { id: 'vg-1', name: 'Passaporte', flags: [false, false, false, false, false, false] },
      { id: 'vg-2', name: 'Visto USA', flags: [false, false, false, false, false, false] },
      { id: 'vg-3', name: 'Disponível para viajar', flags: [false, false, false, false, false, false] },
      { id: 'vg-4', name: 'Condição de saúde para viajar', flags: [false, false, false, false, false, false] },
      { id: 'vg-5', name: 'Viajando', flags: [false, false, false, false, false, false] },
    ],
  },
  {
    id: 'vacinas',
    title: 'Vacinas',
    fields: [
      { id: 'vc-1', name: 'Vacinas', isGroupHeader: true, flags: [false, false, false, false, false, false] },
      { id: 'vc-2', name: 'Dose', isSubItem: true, locked: true, flags: [false, false, false, false, false, false] },
      { id: 'vc-3', name: 'Data', isSubItem: true, locked: true, flags: [false, false, false, false, false, false] },
      { id: 'vc-4', name: 'Laboratório', isSubItem: true, locked: true, flags: [false, false, false, false, false, false] },
    ],
  },
  {
    id: 'drt',
    title: 'DRT',
    fields: [
      { id: 'dr-1', name: 'Número', isGroupHeader: true, locked: true, flags: [true, false, true, false, false, false] },
      { id: 'dr-2', name: 'Ator', isSubItem: true, locked: true, flags: [true, false, true, false, false, false] },
      { id: 'dr-3', name: 'Modelo', isSubItem: true, locked: true, flags: [true, false, true, false, false, false] },
      { id: 'dr-4', name: 'Apresentador', isSubItem: true, locked: true, flags: [true, false, true, false, false, false] },
    ],
  },
  {
    id: 'contas-bancarias',
    title: 'Contas Bancárias',
    fields: [
      { id: 'cb-1', name: 'Nome', flags: [true, false, true, false, true, false] },
      { id: 'cb-2', name: 'Agência', flags: [true, false, true, false, true, false] },
      { id: 'cb-3', name: 'Número', flags: [true, false, true, false, true, false] },
      { id: 'cb-4', name: 'Beneficiário', flags: [true, false, false, false, false, false] },
      { id: 'cb-5', name: 'Pessoa', flags: [true, false, true, false, true, true] },
      { id: 'cb-6', name: 'ID de Registro da Pessoa', flags: [false, false, false, false, false, false] },
      { id: 'cb-7', name: 'Endereço', flags: [true, false, false, false, false, false] },
      { id: 'cb-8', name: 'PIX', flags: [false, false, false, false, false, false] },
      { id: 'cb-9', name: 'SWIFT', flags: [false, false, false, false, false, false] },
      { id: 'cb-10', name: 'IBAN', flags: [false, false, false, false, false, false] },
      { id: 'cb-11', name: 'Chave interbancária', flags: [true, false, false, false, false, false] },
      { id: 'cb-12', name: 'Tipo', flags: [true, false, false, false, false, false] },
      { id: 'cb-13', name: 'Notas', flags: [true, false, false, false, false, false] },
    ],
  },
  {
    id: 'carregar',
    title: 'Carregar',
    fields: [
      { id: 'cg-1', name: 'Book', locked: true, flags: [false, false, true, false, true, false] },
      { id: 'cg-2', name: 'Links de vídeo', locked: true, flags: [false, false, true, false, true, false] },
      { id: 'cg-3', name: 'Documentos', locked: true, flags: [false, false, true, false, true, false] },
    ],
  },
];

export const DEFAULT_ACCENTS = [
  { id: 'acc-pt-neutro', name: 'Português Brasileiro (Neutro)', language: 'Português', isDefault: true },
  { id: 'acc-pt-sp', name: 'Português Paulista', language: 'Português', isDefault: false },
  { id: 'acc-pt-rj', name: 'Português Carioca', language: 'Português', isDefault: false },
  { id: 'acc-pt-ne', name: 'Português Nordestino', language: 'Português', isDefault: false },
  { id: 'acc-pt-sul', name: 'Português Sulista', language: 'Português', isDefault: false },
  { id: 'acc-1', name: 'Inglês Americano', language: 'Inglês', isDefault: false },
  { id: 'acc-2', name: 'Inglês Australiano', language: 'Inglês', isDefault: false },
  { id: 'acc-3', name: 'Awadhi', language: 'Hindi', isDefault: false },
  { id: 'acc-4', name: 'Bengali Bangladeshiano', language: 'Bengali', isDefault: false },
  { id: 'acc-5', name: 'Bhojpuri', language: 'Hindi', isDefault: false },
  { id: 'acc-6', name: 'Bundeli', language: 'Hindi', isDefault: false },
  { id: 'acc-7', name: 'Espanhol Chileno', language: 'Espanhol', isDefault: false },
  { id: 'acc-8', name: 'Bengali influenciado por Chittagonian', language: 'Bengali', isDefault: false },
  { id: 'acc-9', name: 'Espanhol Colombiano', language: 'Espanhol', isDefault: false },
  { id: 'acc-10', name: 'Árabe Egípcio', language: 'Árabe', isDefault: false },
  { id: 'acc-11', name: 'Árabe do Golfo', language: 'Árabe', isDefault: false },
  { id: 'acc-12', name: 'Sotaque de Hokkaido', language: 'Japonês', isDefault: false },
  { id: 'acc-13', name: 'Inglês Indiano', language: 'Inglês', isDefault: false },
  { id: 'acc-14', name: 'Inglês Irlandês', language: 'Inglês', isDefault: false },
  { id: 'acc-15', name: 'Dialeto de Kansai', language: 'Japonês', isDefault: false },
  { id: 'acc-16', name: 'Sotaque de Kyushu', language: 'Japonês', isDefault: false },
  { id: 'acc-17', name: 'Árabe Magrebino', language: 'Árabe', isDefault: false },
  { id: 'acc-18', name: 'Espanhol Mexicano', language: 'Espanhol', isDefault: false },
  { id: 'acc-19', name: 'Árabe Padrão Moderno', language: 'Árabe', isDefault: false },
  { id: 'acc-20', name: 'Sotaque de Moscou', language: 'Russo', isDefault: false },
  { id: 'acc-21', name: 'Mandarim de Singapura', language: 'Mandarim', isDefault: false },
  { id: 'acc-22', name: 'Inglês Sul-africano', language: 'Inglês', isDefault: false },
  { id: 'acc-23', name: 'Sotaque do sul da Rússia', language: 'Russo', isDefault: false },
  { id: 'acc-24', name: 'Mandarim do sudoeste', language: 'Mandarim', isDefault: false },
  { id: 'acc-25', name: 'Sotaque de São Petersburgo', language: 'Russo', isDefault: false },
  { id: 'acc-26', name: 'Mandarim padrão (Putonghua)', language: 'Mandarim', isDefault: false },
  { id: 'acc-27', name: 'Bengali Padrão (Shuddho)', language: 'Bengali', isDefault: false },
  { id: 'acc-28', name: 'Hindi Padrão (Khari Boli)', language: 'Hindi', isDefault: false },
  { id: 'acc-29', name: 'Sylheti', language: 'Bengali', isDefault: false },
  { id: 'acc-30', name: 'Mandarim de Taiwan', language: 'Mandarim', isDefault: false },
  { id: 'acc-31', name: 'Dialeto de Tohoku', language: 'Japonês', isDefault: false },
  { id: 'acc-32', name: 'Russo influenciado pelo ucraniano', language: 'Russo', isDefault: false },
];

function buildOptionItems(options = [], defaultValues = []) {
  const defaultSet = new Set(defaultValues);
  return options.map((opt) => ({
    id: String(opt.value),
    value: String(opt.value),
    label: String(opt.label),
    ...(opt.labelEn ? { labelEn: String(opt.labelEn) } : {}),
    isDefault: defaultSet.has(String(opt.value)),
  }));
}

function buildSkillsDefault() {
  const result = {};
  Object.entries(SKILLS_BY_GROUP).forEach(([groupKey, list]) => {
    result[groupKey] = (list || []).map((label, idx) => ({
      id: `${groupKey}-${idx + 1}`,
      value: label,
      label,
      isDefault: false,
    }));
  });
  return result;
}

export const DEFAULT_TALENT_SETTINGS = {
  schemaVersion: 1,
  categorias: buildOptionItems(CATEGORY_OPTIONS, ['1', '2', '3']),
  etiquetas: TAG_OPTIONS.filter((o) => o.value !== '0').map((opt) => ({
    id: opt.value,
    value: opt.value,
    label: opt.label,
    color: DEFAULT_TAG_COLORS[opt.value] || '#27272A',
    isDefault: opt.value === 'new_face',
  })),
  'tom-da-pele': buildOptionItems(SKIN_TONE_OPTIONS, []),
  'tamanho-do-cabelo': buildOptionItems(HAIR_LENGTH_OPTIONS, []),
  olhos: buildOptionItems(EYES_OPTIONS, ['dark_brown', 'brown']),
  cabelo: buildOptionItems(HAIR_COLOR_OPTIONS, ['black', 'dark_brown', 'brown']),
  'tipo-de-cabelo': buildOptionItems(HAIR_TYPE_OPTIONS, ['straight', 'wavy', 'curly']),
  'identidade-de-genero': buildOptionItems(GENDER_IDENTITY_OPTIONS, ['Female', 'Male']),
  etnias: buildOptionItems(ETHNICITY_OPTIONS, []),
  'atributos-de-perfil': DEFAULT_PROFILE_ATTRIBUTE_SECTIONS,
  'sotaques-de-idioma': DEFAULT_ACCENTS,
  medidas: [
    { id: 'BR', value: 'BR', label: 'BR', isDefault: true },
    { id: 'EUR', value: 'EUR', label: 'EUR', isDefault: false },
    { id: 'US', value: 'US', label: 'US', isDefault: false },
    { id: 'UK', value: 'UK', label: 'UK', isDefault: false },
    { id: 'MX', value: 'MX', label: 'MX', isDefault: false },
  ],
  habilidades: buildSkillsDefault(),
  albuns: [
    { id: 'portfolio', value: 'portfolio', label: 'Portfolio', isDefault: true, isSystem: true },
    { id: 'unselected', value: 'unselected', label: 'Não selecionadas', isDefault: true, isSystem: true },
  ],
  'ficha-online': {
    notifyNewOrder: true,
    notifyUpdateOrder: true,
    defaultInviteExpirationHours: 48,
  },
  compo: {
    activeSetId: 'default',
    sets: [
      {
        id: 'default',
        name: 'Padrão',
        isDefault: true,
        selectedSpecIds: [...DEFAULT_SELECTED_SPEC_IDS],
      },
    ],
  },
  cidades: [
    { id: 'sao-paulo', value: 'São Paulo', label: 'São Paulo', isDefault: true },
    { id: 'rio-de-janeiro', value: 'Rio de Janeiro', label: 'Rio de Janeiro', isDefault: false },
    { id: 'recife', value: 'Recife', label: 'Recife', isDefault: true },
    { id: 'belo-horizonte', value: 'Belo Horizonte', label: 'Belo Horizonte', isDefault: false },
    { id: 'curitiba', value: 'Curitiba', label: 'Curitiba', isDefault: false },
    { id: 'porto-alegre', value: 'Porto Alegre', label: 'Porto Alegre', isDefault: false },
    { id: 'salvador', value: 'Salvador', label: 'Salvador', isDefault: false },
    { id: 'brasilia', value: 'Brasília', label: 'Brasília', isDefault: false },
  ],
  drt: [
    { id: 'ator', value: 'Ator', label: 'Ator', isDefault: true },
    { id: 'modelo', value: 'Modelo', label: 'Modelo', isDefault: true },
    { id: 'apresentador', value: 'Apresentador', label: 'Apresentador', isDefault: false },
  ],
  'categorias-de-site': {
    integrationEnabled: false,
    items: [
      { id: 'site-mainboard', value: 'mainboard', label: 'Mainboard', isDefault: true },
      { id: 'site-new-faces', value: 'new_faces', label: 'New Faces', isDefault: true },
      { id: 'site-commercial', value: 'commercial', label: 'Commercial', isDefault: false },
    ],
  },
  clientCategories: [
    { id: 'cc-agencia', value: 'Agência', label: 'Agência', isDefault: true },
    { id: 'cc-agencia-casting', value: 'Agência Casting', label: 'Agência Casting', isDefault: true },
    { id: 'cc-agencia-mae', value: 'Agência Mãe', label: 'Agência Mãe', isDefault: true },
    { id: 'cc-fotografo', value: 'Fotógrafo', label: 'Fotógrafo', isDefault: true },
    { id: 'cc-produtora', value: 'Produtora', label: 'Produtora', isDefault: true },
    { id: 'cc-outro', value: 'Outro', label: 'Outro', isDefault: true },
  ],
  clientRoles: [
    { id: 'cr-casting', value: 'Produtor(a) de Casting', label: 'Produtor(a) de Casting', isDefault: true },
    { id: 'cr-diretor', value: 'Diretor(a) Criativo(a)', label: 'Diretor(a) Criativo(a)', isDefault: false },
    { id: 'cr-booker', value: 'Booker', label: 'Booker', isDefault: false },
    { id: 'cr-stylist', value: 'Stylist', label: 'Stylist', isDefault: false },
    { id: 'cr-fotografo', value: 'Fotógrafo(a)', label: 'Fotógrafo(a)', isDefault: false },
  ],
};

export function slugifySettingValue(label) {
  const base = String(label || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return base || `item_${Date.now()}`;
}

export function cloneSettingValue(value) {
  return JSON.parse(JSON.stringify(value));
}

export function mergeWithDefaultSettings(rawData) {
  const base = cloneSettingValue(DEFAULT_TALENT_SETTINGS);
  if (!rawData || typeof rawData !== 'object') {
    return base;
  }

  Object.keys(base).forEach((key) => {
    if (key === 'schemaVersion') return;
    const incoming = rawData[key];
    if (incoming === undefined || incoming === null) return;

    if (Array.isArray(base[key])) {
      if (Array.isArray(incoming)) {
        base[key] = incoming;
      }
      return;
    }

    if (typeof base[key] === 'object' && typeof incoming === 'object') {
      base[key] = { ...base[key], ...incoming };
    }
  });

  // Ensure system albums always exist
  if (Array.isArray(base.albuns)) {
    const hasPortfolio = base.albuns.some((a) => a.id === 'portfolio' || a.value === 'portfolio');
    const hasUnselected = base.albuns.some((a) => a.id === 'unselected' || a.value === 'unselected');
    const extraAlbums = base.albuns.filter(
      (a) => a && a.id !== 'portfolio' && a.value !== 'portfolio' && a.id !== 'unselected' && a.value !== 'unselected'
    );
    const portfolioEntry =
      base.albuns.find((a) => a.id === 'portfolio' || a.value === 'portfolio') ||
      DEFAULT_TALENT_SETTINGS.albuns[0];
    const unselectedEntry =
      base.albuns.find((a) => a.id === 'unselected' || a.value === 'unselected') ||
      DEFAULT_TALENT_SETTINGS.albuns[1];

    base.albuns = [
      { ...portfolioEntry, id: 'portfolio', value: 'portfolio', isSystem: true },
      { ...unselectedEntry, id: 'unselected', value: 'unselected', isSystem: true },
      ...extraAlbums,
    ];
    if (!hasPortfolio || !hasUnselected) {
      // normalized above
    }
  }

  return base;
}

export async function seedTalentSettingsIfNeeded(user) {
  if (!user?.uid) return;
  try {
    const docRef = doc(db, SETTINGS_COLLECTION, SETTINGS_DOC_ID);
    const snap = await getDoc(docRef);

    if (!snap.exists()) {
      await setDoc(
        docRef,
        {
          ...cloneSettingValue(DEFAULT_TALENT_SETTINGS),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          updatedBy: user.displayName || user.email || user.uid,
        },
        { merge: true }
      );
      return;
    }

    const existing = snap.data() || {};
    const missingPatch = {};
    Object.keys(DEFAULT_TALENT_SETTINGS).forEach((key) => {
      if (existing[key] === undefined) {
        missingPatch[key] = cloneSettingValue(DEFAULT_TALENT_SETTINGS[key]);
      }
    });

    if (Object.keys(missingPatch).length > 0) {
      await setDoc(
        docRef,
        {
          ...missingPatch,
          schemaVersion: 1,
          updatedAt: serverTimestamp(),
          updatedBy: user.displayName || user.email || user.uid,
        },
        { merge: true }
      );
    }
  } catch (err) {
    console.warn('Não foi possível inicializar configurações globais:', err);
  }
}

export function subscribeToTalentSettings(onData, onError) {
  const docRef = doc(db, SETTINGS_COLLECTION, SETTINGS_DOC_ID);
  return onSnapshot(
    docRef,
    (snap) => {
      if (!snap.exists()) {
        onData(cloneSettingValue(DEFAULT_TALENT_SETTINGS));
        return;
      }
      onData(mergeWithDefaultSettings(snap.data()));
    },
    (err) => {
      console.warn('Erro ao sincronizar configurações globais, usando padrões:', err);
      onData(cloneSettingValue(DEFAULT_TALENT_SETTINGS));
      if (typeof onError === 'function') onError(err);
    }
  );
}

export async function saveTalentSettingsSection(sectionKey, nextValue, actor = null) {
  const docRef = doc(db, SETTINGS_COLLECTION, SETTINGS_DOC_ID);
  const actorLabel =
    actor?.displayName || actor?.email || actor?.uid || 'Booker';

  await setDoc(
    docRef,
    {
      [sectionKey]: nextValue,
      schemaVersion: 1,
      updatedAt: serverTimestamp(),
      updatedBy: actorLabel,
    },
    { merge: true }
  );

  try {
    await logActivity({
      action: 'settings_updated',
      talentId: 'app_settings',
      talentName: `Configurações (${sectionKey})`,
      details: `${actorLabel} atualizou a seção ${sectionKey}`,
      actorOverride: actorLabel,
    });
  } catch {
    // Logging must never block settings updates
  }
}

export async function resetTalentSettingsSection(sectionKey, actor = null) {
  const defaultVal = DEFAULT_TALENT_SETTINGS[sectionKey];
  if (defaultVal === undefined) return;
  const cloned = cloneSettingValue(defaultVal);
  await saveTalentSettingsSection(sectionKey, cloned, actor);
  return cloned;
}
