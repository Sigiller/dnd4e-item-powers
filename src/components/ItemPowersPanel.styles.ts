import styled from "styled-components";

export const Panel = styled.fieldset<{ $dragOver: boolean }>`
  margin: 4px 0 6px;
  padding: 4px 8px 6px;
  border: 1px solid var(--color-border-light-tertiary, #b5b3a4);
  border-radius: ${({ theme }) => theme.radiusControl};
  outline: ${({ $dragOver }) => ($dragOver ? "2px dashed var(--color-border-highlight, #ff6400)" : "none")};
`;

export const Legend = styled.legend`
  padding: 0 4px;
  font-weight: bold;
`;

export const PowerRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 3px 0;
  border-bottom: 1px solid var(--color-border-light-2, rgba(0, 0, 0, 0.1));
`;

export const PowerName = styled.div`
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;

  a {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    cursor: pointer;
  }
`;

export const PowerMeta = styled.span`
  font-size: ${({ theme }) => theme.fontSize};
  color: var(--color-text-secondary, #6b6b6b);
`;

export const IconButton = styled.button`
  && {
    flex: 0 0 auto;
    width: 24px;
    height: 24px;
    padding: 0;
    margin: 0;
    line-height: 1;
  }
`;

export const Controls = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 6px;
`;

export const LinkSelect = styled.select`
  flex: 1 1 12em;
  min-width: 0;
`;

export const TextButton = styled.button`
  && {
    flex: 0 0 auto;
    width: auto;
    margin: 0;
    padding: 0 8px;
    white-space: nowrap;
  }
`;

export const Empty = styled.p`
  margin: 4px 0 0;
  font-size: ${({ theme }) => theme.fontSize};
  color: var(--color-text-secondary, #6b6b6b);
`;
