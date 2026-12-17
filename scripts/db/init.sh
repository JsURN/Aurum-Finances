# Carregado pelo entrypoint oficial apenas durante a inicialização do diretório.
# A conta de saúde deixa o cache de autenticação da aplicação intacto.
docker_process_sql <<SQL
  REVOKE ALL PRIVILEGES, GRANT OPTION FROM '${MYSQL_USER}'@'%';
  GRANT SELECT ON \`${MYSQL_DATABASE//_/\\_}\`.* TO '${MYSQL_USER}'@'%';
  CREATE USER '${MYSQL_DATABASE}_probe'@'127.0.0.1' IDENTIFIED BY '$(< /run/aurum/probe)';
  GRANT SELECT ON \`${MYSQL_DATABASE//_/\\_}\`.* TO '${MYSQL_DATABASE}_probe'@'127.0.0.1';
SQL
