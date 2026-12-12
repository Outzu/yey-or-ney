export interface GroupRecord {
  id: string;
  /** Codul de invitație; cine îl are poate intra. */
  code: string;
  name: string;
  /** Versiunea pozei de grup; imaginea stă separat. */
  photo?: string;
  ownerId: string;
  /** Id-urile conturilor, în ordinea intrării; proprietarul e primul. */
  members: string[];
  /** Fanii demo intră în scor, ca grupul să poată fi încercat și de unul singur. */
  demoFriends: boolean;
  /** Lipsește la grupurile vechi, care rămân private. */
  isPublic?: boolean;
  createdAt: string;
}

/** Firestore în realitate, memorie în teste și cu LOCAL_ACCOUNTS. */
export interface GroupStore {
  get(id: string): Promise<GroupRecord | undefined>;
  byCode(code: string): Promise<GroupRecord | undefined>;
  forUser(userId: string): Promise<GroupRecord[]>;
  create(group: GroupRecord): Promise<void>;
  /** Întoarce false când grupul nu există sau e plin. */
  addMember(id: string, userId: string, limit: number): Promise<boolean>;
  /** Scoate membrul; ultimul membru șterge grupul, iar proprietarul își predă rolul. */
  removeMember(id: string, userId: string): Promise<void>;
  listPublic(limit: number): Promise<GroupRecord[]>;
  /** Creează grupul dacă nu există deja. */
  ensure(group: GroupRecord): Promise<void>;
  setDemoFriends(id: string, on: boolean): Promise<void>;
  setPublic(id: string, on: boolean): Promise<void>;
  photo(id: string): Promise<Buffer | undefined>;
  setPhoto(id: string, jpeg: Buffer, version: string): Promise<void>;
  /** Șterge grupul cu tot cu poză. */
  delete(id: string): Promise<void>;
}
