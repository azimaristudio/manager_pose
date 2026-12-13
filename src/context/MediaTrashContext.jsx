import { createContext, useContext } from 'react';

const DEFAULT_MEDIA_TRASH = {
  trashItems: [],
  trashCount: 0,
  trashLoading: false,
  isTrashOpen: false,
  openTrash: () => {},
  closeTrash: () => {},
};

export const MediaTrashContext = createContext(DEFAULT_MEDIA_TRASH);

export function useMediaTrash() {
  return useContext(MediaTrashContext) || DEFAULT_MEDIA_TRASH;
}
