export type SpaceType = 'personal' | 'trip' | 'home' | 'couple' | 'friends' | 'event';

export type SpaceModel = {
  id: string;
  name: string;
  type: SpaceType;
  members?: SpaceMemberModel[];
  budgetLimit?: number;
  createdAt: number;
};

export type ExpenseModel = {
  id: string;
  spaceId: string;
  amount: number;
  categoryId: string;
  note?: string;
  isPaid: boolean;
  spentAt: number;
  createdAt: number;
};

export type CategoryModel = {
  id: string;
  name: string;
  icon: string;
};

export type SpaceMemberModel = {
  id: string;
  spaceId: string;
  name: string;
};

export type ExpenseShareModel = {
  expenseId: string;
  memberId: string;
  shareAmount: number;
};
