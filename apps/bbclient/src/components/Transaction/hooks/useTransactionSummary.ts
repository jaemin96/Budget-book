"use client";

import { useQuery } from "@apollo/client";
import { GET_TRANSACTION_SUMMARY } from "@/graphql/queries/Transaction";
import { PeriodRange } from "@/lib/period";
import { TransactionCategory, TransactionType } from "@/model/transaction.model";

export interface TransactionSummary {
  income: number;
  expense: number;
  transfer: number;
  count: number;
  categories: {
    type: TransactionType;
    category: TransactionCategory | null;
    amount: number;
    count: number;
  }[];
}

const EMPTY: TransactionSummary = { income: 0, expense: 0, transfer: 0, count: 0, categories: [] };

export const useTransactionSummary = (range: PeriodRange = {}) => {
  const { data, loading, error, refetch } = useQuery(GET_TRANSACTION_SUMMARY, {
    variables: { input: { from: range.from, to: range.to } },
    fetchPolicy: "cache-and-network",
  });
  return {
    summary: (data?.getTransactionSummary as TransactionSummary | undefined) ?? EMPTY,
    loading,
    error,
    refetch,
  };
};
