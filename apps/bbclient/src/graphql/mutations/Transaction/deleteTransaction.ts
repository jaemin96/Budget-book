import { gql } from "@apollo/client";

export const DELETE_TRANSACTION = gql`
  mutation DeleteTransaction($input: DeleteTransactionInput!) {
    deleteTransaction(input: $input) {
      id
    }
  }
`;
