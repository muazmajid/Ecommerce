// TRACE.PK CI/CD pipeline
//
//   Checkout -> Static checks -> Build images -> Smoke test (full stack)
//            -> Push images (main + REGISTRY set) -> Deploy (DEPLOY=true)
//
// Everything runs through Docker, so Jenkins only needs the docker CLI + compose
// plugin (see jenkins/Dockerfile) - no Node or MySQL installed on Jenkins itself.
//
// Jenkins credentials used (Manage Jenkins -> Credentials):
//   registry-credentials  Username/password for the image registry   (push stage)
//   deploy-ssh-key        SSH private key for the deploy server       (deploy stage)

pipeline {
  agent any

  options {
    timestamps()
    disableConcurrentBuilds()
    timeout(time: 30, unit: 'MINUTES')
    buildDiscarder(logRotator(numToKeepStr: '20'))
  }

  // Poll GitHub every ~5 minutes (works without a public webhook endpoint).
  triggers { pollSCM('H/5 * * * *') }

  parameters {
    string(name: 'REGISTRY', defaultValue: '',
           description: 'Image namespace, e.g. "youruser" (Docker Hub) or "<acct>.dkr.ecr.<region>.amazonaws.com/tracepk". Empty = do not push.')
    string(name: 'REGISTRY_LOGIN_HOST', defaultValue: '',
           description: 'Registry host for docker login. Empty = Docker Hub.')
    booleanParam(name: 'DEPLOY', defaultValue: false,
           description: 'Deploy to the server below after pushing (main branch only).')
    string(name: 'DEPLOY_HOST', defaultValue: '', description: 'user@host of the deploy server')
    string(name: 'DEPLOY_PATH', defaultValue: '/opt/tracepk', description: 'Folder on the server holding docker-compose.yml and .env')
  }

  environment {
    COMPOSE_PROJECT_NAME = "tracepk-ci-${env.BUILD_NUMBER}"
    CI_ADMIN_EMAIL       = 'ci-admin@trace.pk'
    CI_ADMIN_PASSWORD    = 'CiAdminPass123'
  }

  stages {
    stage('Checkout') {
      steps {
        checkout scm
        script {
          env.IMAGE_TAG = sh(script: 'git rev-parse --short=7 HEAD', returnStdout: true).trim()
          env.IS_MAIN   = ((env.BRANCH_NAME ?: env.GIT_BRANCH ?: '').endsWith('main')).toString()
        }
        sh 'docker version --format "docker {{.Server.Version}}" && docker compose version'
        echo "Building commit ${env.IMAGE_TAG} (main branch: ${env.IS_MAIN})"
      }
    }

    stage('Static checks') {
      parallel {
        stage('Backend: syntax check') {
          steps { sh 'docker build --target check -t tracepk-backend-check:${IMAGE_TAG} backend' }
        }
        stage('Frontend: typecheck + build') {
          steps { sh 'docker build --target build -t tracepk-frontend-build:${IMAGE_TAG} frontend' }
        }
      }
    }

    stage('Build images') {
      steps {
        sh '''
          # Throw-away config for the CI stack (random secrets, never committed)
          rand() { head -c 24 /dev/urandom | od -An -tx1 | tr -d " \\n"; }
          cat > .env.ci <<ENV
WEB_PORT=$((20000 + BUILD_NUMBER % 1000))
CLIENT_ORIGIN=http://localhost
MYSQL_ROOT_PASSWORD=$(rand)
DB_NAME=OnlineClothingBrand
DB_USER=tracepk
DB_PASSWORD=$(rand)
JWT_SECRET=$(rand)$(rand)
ADMIN_EMAIL=${CI_ADMIN_EMAIL}
ADMIN_PASSWORD=${CI_ADMIN_PASSWORD}
IMAGE_TAG=${IMAGE_TAG}
ENV
          [ -n "${REGISTRY}" ] && echo "REGISTRY=${REGISTRY}" >> .env.ci
          docker compose --env-file .env.ci build
        '''
      }
    }

    stage('Smoke test') {
      steps {
        sh '''
          docker compose --env-file .env.ci up -d --wait --wait-timeout 240
          docker compose --env-file .env.ci ps

          # Everything below goes browser -> nginx -> backend -> MySQL
          W="docker compose --env-file .env.ci exec -T frontend wget -qO-"

          echo "== home page served by nginx";   $W http://127.0.0.1/ | grep -q '<div id="root"'
          echo "== API health via proxy";        $W http://127.0.0.1/api/health | grep -q '"success":true'
          echo "== seeded products via MySQL";   $W "http://127.0.0.1/api/products?limit=1" | grep -q '"product_name"'
          echo "== categories";                  $W http://127.0.0.1/api/products/categories | grep -q '"category_name"'
          echo "== admin login (seeded admin)";  $W --header='Content-Type: application/json' \\
                 --post-data="{\\"email\\":\\"${CI_ADMIN_EMAIL}\\",\\"password\\":\\"${CI_ADMIN_PASSWORD}\\"}" \\
                 http://127.0.0.1/api/admin/login | grep -q '"token"'
          echo "Smoke test passed"
        '''
      }
    }

    stage('Push images') {
      when { expression { env.IS_MAIN == 'true' && params.REGISTRY?.trim() } }
      steps {
        withCredentials([usernamePassword(credentialsId: 'registry-credentials',
                                          usernameVariable: 'REG_USER', passwordVariable: 'REG_PASS')]) {
          sh '''
            echo "$REG_PASS" | docker login ${REGISTRY_LOGIN_HOST} -u "$REG_USER" --password-stdin
            for svc in db backend frontend; do
              img="${REGISTRY}/tracepk-${svc}"
              docker push "${img}:${IMAGE_TAG}"
              docker tag  "${img}:${IMAGE_TAG}" "${img}:latest"
              docker push "${img}:latest"
            done
            docker logout ${REGISTRY_LOGIN_HOST}
          '''
        }
      }
    }

    stage('Deploy') {
      when { expression { env.IS_MAIN == 'true' && params.DEPLOY && params.DEPLOY_HOST?.trim() && params.REGISTRY?.trim() } }
      steps {
        sshagent(credentials: ['deploy-ssh-key']) {
          sh '''
            scp -o StrictHostKeyChecking=accept-new docker-compose.yml ${DEPLOY_HOST}:${DEPLOY_PATH}/docker-compose.yml
            ssh -o StrictHostKeyChecking=accept-new ${DEPLOY_HOST} \\
              "cd ${DEPLOY_PATH} && export REGISTRY=${REGISTRY} IMAGE_TAG=${IMAGE_TAG} && \\
               docker compose pull && docker compose up -d --remove-orphans && docker image prune -f"
          '''
        }
      }
    }
  }

  post {
    always {
      sh '''
        [ -f .env.ci ] && docker compose --env-file .env.ci down -v --remove-orphans || true
        rm -f .env.ci
      '''
    }
    success { echo "Pipeline OK - commit ${env.IMAGE_TAG}" }
    failure { echo 'Pipeline FAILED - check the stage logs above' }
  }
}
