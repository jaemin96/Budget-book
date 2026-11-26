import { GET_ACCOUNT_LIST } from "@/graphql/queries/Account/getAccountList";
import { getBankMeta } from "@/constants/data/account.data";
import { useQuery } from "@apollo/client";

export interface AccountOption {
  value: number;
  label: string;
  bankName: string;
}

export interface AccountSummary extends AccountOption {
  totalBalance: number;
  availableBalance: number;
  savingBalance: number;
  fixedDepositBalance: number;
  investmentBalance: number;
  holdBalance: number;
}

export const useAccounts = () => {
  const { data, loading, error, refetch } = useQuery(GET_ACCOUNT_LIST, {
    variables: {
      input: {},
    },
    fetchPolicy: "cache-and-network",
  });

  const list: AccountSummary[] =
    data?.getAccountList?.accounts
      ?.map((acc: any) => ({
        value: acc.id,
        label: getBankMeta(acc.bankName).name,
        bankName: acc.bankName,
        totalBalance: Number(acc.totalBalance ?? 0),
        availableBalance: Number(acc.availableBalance ?? 0),
        savingBalance: Number(acc.savingBalance ?? 0),
        fixedDepositBalance: Number(acc.fixedDepositBalance ?? 0),
        investmentBalance: Number(acc.investmentBalance ?? 0),
        holdBalance: Number(acc.holdBalance ?? 0),
      }))
      .sort((a: AccountSummary, b: AccountSummary) => a.value - b.value) ?? [];

  const accounts: AccountOption[] = list.map(({ value, label, bankName }) => ({ value, label, bankName }));

  return { accounts, list, loading, error, refetch };
};
