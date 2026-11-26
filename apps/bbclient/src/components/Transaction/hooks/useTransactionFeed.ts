"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useApolloClient } from "@apollo/client";
import { GET_TRANSACTION_LIST } from "@/graphql/queries/Transaction";
import { Transaction, TransactionType } from "@/model/transaction.model";

interface FeedOptions {
  type?: TransactionType;
  size?: number;
}

/**
 * 서버 페이지네이션(page/size)을 그대로 사용해 거래 목록을 이어 붙여 불러옵니다.
 * 서버에 날짜 범위 필터가 없어서 "이번 달" 같은 기간 필터는 클라이언트에서 처리합니다.
 */
export const useTransactionFeed = ({ type, size = 20 }: FeedOptions = {}) => {
  const client = useApolloClient();
  const [items, setItems] = useState<Transaction[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const requestId = useRef(0);

  const fetchPage = useCallback(
    async (target: number) => {
      const { data } = await client.query({
        query: GET_TRANSACTION_LIST,
        variables: { input: { page: target, size, ...(type ? { type } : {}) } },
        fetchPolicy: "network-only",
      });
      return data?.getTransactionList;
    },
    [client, size, type],
  );

  const reload = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchPage(1);
      if (id !== requestId.current) return;
      setItems(res?.transactions ?? []);
      setTotalPages(res?.totalPages ?? 1);
      setTotalCount(res?.totalCount ?? res?.transactions?.length ?? 0);
      setPage(1);
    } catch (e) {
      if (id === requestId.current) setError(e as Error);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [fetchPage]);

  const loadMore = useCallback(async () => {
    if (loadingMore || page >= totalPages) return;
    setLoadingMore(true);
    try {
      const res = await fetchPage(page + 1);
      setItems((prev) => {
        const seen = new Set(prev.map((t) => t.id));
        return [...prev, ...(res?.transactions ?? []).filter((t: Transaction) => !seen.has(t.id))];
      });
      setPage((p) => p + 1);
    } catch (e) {
      setError(e as Error);
    } finally {
      setLoadingMore(false);
    }
  }, [fetchPage, loadingMore, page, totalPages]);

  useEffect(() => {
    reload();
  }, [reload]);

  return {
    items,
    loading,
    loadingMore,
    error,
    totalCount,
    hasMore: page < totalPages,
    loadMore,
    reload,
  };
};
