import { gql } from "@apollo/client";

export const GET_TRANSACTION_SUMMARY = gql`
  query GetTransactionSummary($input: GetTransactionSummaryInput) {
    getTransactionSummary(input: $input) {
      income
      expense
      transfer
      count
      categories {
        type
        category
        amount
        count
      }
    }
  }
`;
